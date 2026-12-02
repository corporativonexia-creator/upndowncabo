import { createClient } from "@/lib/supabase/server";
import { productKeyFor, type ShareableProduct } from "./product-share";
import { onlinePrice,matchOnlineCampaign,type PublicCampaign } from "./online-pricing";
import { scoreRelated, type SimilarityInput } from "./related-similarity";

/** Visible, purchasable relations. Each card is a product or an exact live variant. */
export type RelatedProduct = {
  id: string;
  key: string;
  name: string;
  brand: string | null;
  price: number;
  comparePrice?: number|null;
  campaignPercent?: number;
  currency: string;
  stock: number;
  image: string | null;
  relation: string;
};

type ProductRow = {
  id: string; name: string; category_id: string | null; brand: string | null; sku:string|null;barcode:string|null;
  model: string | null; item_condition: string | null; specifications: Record<string,unknown> | null; price: number | null; sale_price: number | null;
  currency: string | null; stock: number | null; cover_image_url: string | null;
  product_images: Array<{ image_url: string; is_primary: boolean; sort_order: number }> | null;
};
type VariantRow = {
  id: string; product_id: string; title: string | null; sku: string | null; barcode:string|null;
  price: number | null; sale_price: number | null; stock: number | null;
  attributes: Record<string, unknown> | null;
};

function photo(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try { const url = new URL(value); return url.protocol === "https:" ? url.toString() : null; }
  catch { return null; }
}
function amount(value: unknown, fallback = 0) {
  const n = Number(value ?? fallback);
  return Number.isFinite(n) ? n : fallback;
}

/** In-stock alternatives from the exact category. Never fill with other categories. */
export async function findRelatedProducts(current: ShareableProduct): Promise<RelatedProduct[]> {
  if(!current.categoryId)return [];
  const db=await createClient();
  const categoryId=current.categoryId;
  const projection="id,name,category_id,brand,model,item_condition,specifications,sku,barcode,price,sale_price,currency,stock,cover_image_url,product_images(image_url,is_primary,sort_order)";
  const parents=new Map<string,ProductRow>();
  const campaignsPromise=db.rpc("pos22_public_active_promotions");
  // Paginate deterministically so older, closer matches are not discarded.
  for(let offset=0;offset<10000;offset+=300){
    const result=await db.from("products").select(projection).eq("status","active").eq("online_visible",true)
      .eq("category_id",categoryId).order("id",{ascending:true}).range(offset,offset+299);
    if(result.error)return [];
    const batch=(result.data||[]) as ProductRow[];
    for(const row of batch)if(row.category_id===categoryId)parents.set(row.id,row);
    if(batch.length<300)break;
  }
  const campaignsResult=await campaignsPromise;
  if(campaignsResult.error&& !["PGRST202","42883"].includes(String(campaignsResult.error.code||"")))return [];
  const campaigns=(Array.isArray(campaignsResult.data)?campaignsResult.data:[]) as PublicCampaign[];
  const parentIds=[...parents.keys()];
  if (!parentIds.length) return [];
  const variantsByParent = new Map<string,VariantRow[]>();
  // Bounded API calls avoid a large PostgREST IN clause and its default row cap.
  // Stage 9: bounded concurrency, not one network roundtrip per group.
  // Three requests at a time is enough without overloading the database.
  const batches: string[][]=[];
  for(let i=0;i<parentIds.length;i+=35)batches.push(parentIds.slice(i,i+35));
  for(let i=0;i<batches.length;i+=3){
    const results=await Promise.all(batches.slice(i,i+3).map(ids=>
      db.from("product_variants")
        .select("id,product_id,title,sku,barcode,price,sale_price,stock,attributes")
        .in("product_id",ids).eq("is_active",true).order("id",{ascending:true}).limit(700)
    ));
    for(const result of results){
      if(result.error)return [];
      for(const variant of (result.data||[]) as VariantRow[]){
        const entries=variantsByParent.get(variant.product_id)||[];
        entries.push(variant);
        variantsByParent.set(variant.product_id,entries);
      }
    }
  }

  const source: SimilarityInput={...current,image:current.images.length>0};
  const rows: Array<{product:RelatedProduct;score:number;tier:number;priceDistance:number}>=[];
  function append(product: RelatedProduct,parent: ProductRow,attrs:Record<string,unknown>){
    const match=scoreRelated(source,{
      name:product.name,brand:parent.brand,model:parent.model,condition:parent.item_condition||"",
      category:current.category,categoryId:parent.category_id,parentId:parent.id,
      price:product.price,currency:product.currency,stock:product.stock,
      image:Boolean(product.image),specifications:{...(parent.specifications||{}),...attrs},
    });
    if(match)rows.push({...match,product:{...product,relation:match.relation}});
  }
  for(const parent of parents.values()) {
    const images=(parent.product_images || []).slice().sort((a,b)=>
      Number(Boolean(b.is_primary))-Number(Boolean(a.is_primary)) ||
      amount(a.sort_order)-amount(b.sort_order));
    const mainImage=photo(parent.cover_image_url) || images.map(i=>photo(i.image_url)).find(Boolean) || null;
    const siblings=variantsByParent.get(parent.id) || [];
    if(siblings.length) {
      for(const variant of siblings){
        if(variant.id===current.variantId||amount(variant.stock)<=0) continue;
        const title=String(variant.title||variant.sku||"").trim();
        const displayName=title && !/^(principal|única|unica)$/i.test(title)
          ? parent.name+" · "+title : parent.name;
        const list=amount(variant.price,parent.price ?? 0);
        const special=variant.sale_price ?? (variant.price==null?parent.sale_price:null);
        const campaign=matchOnlineCampaign(campaigns,{categoryId:parent.category_id,sku:variant.sku,parentSku:parent.sku,barcode:variant.barcode,parentBarcode:parent.barcode});
        const pricing=onlinePrice({price:list,salePrice:special,campaignPercent:Number(campaign?.discount_percent||0)});
        const price=pricing.price;
        if(price<=0) continue;
        const attrs=variant.attributes||{};
        append({
          id:"variant:"+variant.id,
          key:productKeyFor({id:parent.id,variant_id:variant.id,name:displayName}),
          name:displayName,brand:parent.brand,price,comparePrice:pricing.comparePrice,campaignPercent:pricing.campaignPercent,currency:parent.currency||"MXN",
          stock:Math.max(0,amount(variant.stock)),relation:"Misma categoría",
          image:photo(attrs.image_url)||photo(attrs.photo_url)||mainImage,
        },parent,attrs);
      }
    } else if(parent.id!==current.parentId&&amount(parent.stock)>0){
      const list=amount(parent.price);
      const special=parent.sale_price;
      const campaign=matchOnlineCampaign(campaigns,{categoryId:parent.category_id,sku:parent.sku,barcode:parent.barcode});
      const pricing=onlinePrice({price:list,salePrice:special,campaignPercent:Number(campaign?.discount_percent||0)});
      const price=pricing.price;
      if(price<=0)continue;
      append({
        id:parent.id,key:productKeyFor({id:parent.id,name:parent.name}),
        name:parent.name,brand:parent.brand,price,comparePrice:pricing.comparePrice,campaignPercent:pricing.campaignPercent,currency:parent.currency||"MXN",
        stock:Math.max(0,amount(parent.stock)),relation:"Misma categoría",image:mainImage,
      },parent,{});
    }
  }
  return rows.sort((a,b)=>a.tier-b.tier || b.score-a.score || a.priceDistance-b.priceDistance || a.product.name.localeCompare(b.product.name) || a.product.id.localeCompare(b.product.id))
    .slice(0,96).map(row=>row.product);
}
