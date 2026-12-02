"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { productPageUrl, type ShareableProduct } from "@/lib/storefront/product-share";
import { VS_GOLF_LOGO, VS_GOLF_INSTAGRAM } from "./vs-golf";
import { useStorefrontLanguage } from "./use-storefront-language";
import "./product-detail.css";

type Affiliate = { code: string; seller_name: string; seller_phone?: string | null; expires_at: number; seller_id?: string };
const AFFILIATE_KEY = "upDownAffiliateReferral";
const DAYS_30 = 30 * 24 * 60 * 60 * 1000;

function existingAffiliate(): Affiliate | null {
  try {
    const saved = JSON.parse(localStorage.getItem(AFFILIATE_KEY) || "null") as Affiliate | null;
    return saved && saved.code && Number(saved.expires_at) > Date.now() ? saved : null;
  } catch { return null; }
}

function normalizedCode(value: string | null) {
  return (value || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 48);
}

function amount(value: number, currency: string) {
  try { return new Intl.NumberFormat("es-MX", { style: "currency", currency: currency || "MXN" }).format(value); }
  catch { return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(value); }
}

type DetailIconName = "chat" | "trade" | "share" | "link" | "pin" | "cart" | "check" | "arrow";
function DetailIcon({ name }: { name: DetailIconName }) {
  const paths: Record<DetailIconName, React.ReactNode> = {
    chat: <><path d="M20.5 11.5a8.5 8.5 0 0 1-12.7 7.4L3 21l1.9-4.8a8.5 8.5 0 1 1 15.6-4.7Z"/><path d="M8 10h8M8 14h5"/></>,
    trade: <><path d="M4 7h15l-3-3m3 3-3 3M20 17H5l3-3m-3 3 3 3"/></>,
    share: <><path d="m8 11 8-5m-8 7 8 5"/><circle cx="5" cy="12" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="19" cy="19" r="3"/></>,
    link: <><path d="m10 13 4-4M8 16l-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 1 1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0" transform="translate(1 0)"/></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    cart: <><path d="M3 4h2l2.1 10.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L20 8H6.2"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5"/>
  };
  return <svg className="ud-detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}

export default function ProductDetail({ product, preview }: { product: ShareableProduct; preview: boolean }) {
  const language = useStorefrontLanguage();
  const t = (es: string, en: string) => language === "en" ? en : es;
  const [active, setActive] = useState(0);
  const [affiliate, setAffiliate] = useState<Affiliate | null>(null);
  const [copied, setCopied] = useState(false);
  const [added, setAdded] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [cartMessage, setCartMessage] = useState("");
  const [variants, setVariants] = useState<Array<{id:string;title:string;stock:number}>>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [cartUnits, setCartUnits] = useState(0);
  const [returnCatalogUrl, setReturnCatalogUrl] = useState<string | null>(null);

  useEffect(() => {
    const saved = existingAffiliate();
    // Defer browser-storage hydration to avoid a synchronous effect update.
    void Promise.resolve().then(() => setAffiliate(saved));
    const code = normalizedCode(new URLSearchParams(window.location.search).get("ref"));
    if (!code || code === saved?.code) return;
    const endpoint = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!endpoint || !key) return;
    let cancelled = false;
    const client = createClient(endpoint, key);
    client.rpc("resolve_affiliate_ref", { p_code: code }).then(({ data, error }) => {
      if (cancelled || error) return;
      const row = Array.isArray(data) ? data[0] : null;
      if (!row?.code || !row?.seller_name) return;
      const linked: Affiliate = {
        seller_id: row.seller_id,
        code: normalizedCode(String(row.code)),
        seller_name: String(row.seller_name),
        seller_phone: String(row.seller_phone || row.phone || ""),
        expires_at: Date.now() + DAYS_30,
      };
      try { localStorage.setItem(AFFILIATE_KEY, JSON.stringify({ ...linked, captured_at: Date.now() })); } catch {}
      setAffiliate(linked);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!product.hasVariants || product.variantId) return;
    const endpoint = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!endpoint || !key) return;
    let cancelled = false;
    const client = createClient(endpoint, key);
    client.from("product_variants").select("id,title,sku,stock,is_active")
      .eq("product_id",product.parentId).eq("is_active",true).order("sku")
      .then(({data,error}) => {
        if(cancelled||error)return;
        setVariants((data||[]).map(v=>({id:String(v.id),title:String(v.title||v.sku||""),stock:Number(v.stock)||0})));
      });
    return ()=>{cancelled=true;};
  }, [product.hasVariants,product.variantId,product.parentId]);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(preview ? "upDownPreviewCatalogReturnUrl" : "upDownPublicCatalogReturnUrl");
      const catalogPath = preview ? /^\/vista-previa(?:[?#]|$)/ : /^\/(?:[?#]|$)/;
      if (stored && catalogPath.test(stored)) {
        void Promise.resolve().then(() => setReturnCatalogUrl(stored));
      }
    } catch { /* private browsing may block storage */ }
    const syncCart=()=>{
      try {
        const stored=JSON.parse(localStorage.getItem("upDownCart") || "[]");
        const count=Array.isArray(stored)?stored.reduce((sum:number,item:{quantity?:number})=>sum+Math.max(0,Number(item.quantity)||0),0):0;
        setCartUnits(count);
      } catch { setCartUnits(0); }
    };
    syncCart();
    window.addEventListener("storage",syncCart);
    window.addEventListener("updown:cart-update",syncCart);
    return ()=>{
      window.removeEventListener("storage",syncCart);
      window.removeEventListener("updown:cart-update",syncCart);
    };
  }, [preview]);

  // Customer-facing links always use the permanent public product route.
  // Preview-only variant/related navigation remains on /vista-previa/producto.
  const link = productPageUrl(product.key, false, affiliate?.code || null);
  const shareDescription = t("Descubre sus características, precio y disponibilidad", "See its features, price and availability");
  const whatsappMessage = `🏌️ *${product.name}*\n\n${shareDescription} · *UP AND DOWN Cabo*.\n\n👉 ${t("Más información y fotos", "More information and photos")}: ${link}`;
  const contactNumber = String(affiliate?.seller_phone || "526243554700").replace(/\D/g, "").replace(/^([0-9]{10})$/, "52$1");
  const skuLine = product.sku ? "\nSKU: " + product.sku : "";
  const contactText = t("Hola", "Hi") + " " + (affiliate?.seller_name || "UP AND DOWN") +
    " 👋\n" + t("Quiero información sobre", "I’d like information about") + " *" + product.name + "*." + skuLine +
    "\n" + t("Precio publicado", "Listed price") + ": " + amount(product.price, product.currency) + "\n" + link;
  const contactLink = "https://wa.me/" + contactNumber + "?text=" + encodeURIComponent(contactText);
  const referralLine = affiliate?.code
    ? `${t("Estoy comprando con la referencia de", "I’m shopping with a referral from")} ${affiliate.seller_name} (${affiliate.code}).\n`
    : "";
  const tradeText = t("Hola", "Hi") + " UP AND DOWN 👋\n" + referralLine +
    t("Estoy viendo este equipo", "I’m interested in this equipment") + ": *" + product.name + "*." + skuLine +
    "\n" + t("Tengo equipo de golf que podría dar a cuenta. ¿Me explican cómo funciona la valoración en tienda?",
      "I have golf equipment I might trade in. How does your in-store appraisal work?") + "\n" + link;
  const tradeLink = "https://wa.me/526243554700?text=" + encodeURIComponent(tradeText);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      // The browser may disable clipboard outside secure contexts.
      setCopied(false);
      window.prompt(t("Copia el enlace de este producto:", "Copy this product link:"), link);
    }
  }

  function openWhatsAppShare() {
    window.open("https://wa.me/?text=" + encodeURIComponent(whatsappMessage), "_blank", "noopener,noreferrer");
  }

  async function nativeShare() {
    if (navigator.share) {
      try { await navigator.share({ title: product.name + " | UP AND DOWN Cabo", text: t("Descubre sus características, precio y disponibilidad en UP AND DOWN Cabo.", "See its features, price and availability at UP AND DOWN Cabo."), url: link }); return; }
      catch (error) { if ((error as Error)?.name === "AbortError") return; }
    }
    await copyLink();
  }

  function addToCart() {
    if (product.stock <= 0) { setCartMessage(t("Este artículo está agotado.", "This item is sold out.")); return; }
    if (product.hasVariants && !product.variantId) {
      setCartMessage(t("Elige una variante específica antes de agregar este producto al carrito.", "Choose a variant before adding this product to the cart."));
      return;
    }
    try {
      const raw = JSON.parse(localStorage.getItem("upDownCart") || "[]") as Array<Record<string, unknown>>;
      const cart = Array.isArray(raw) ? raw : [];
      const match = cart.find(item => item.id === product.id);
      const next = Number(match?.quantity || 0) + 1;
      if (next > product.stock) { setAdded(false); setCartMessage(t("Ya alcanzaste las existencias disponibles.", "You’ve reached the available stock limit.")); return; }
      if (match) match.quantity = next;
      else cart.push({
        id: product.id, variant_id: product.variantId, parent_id: product.parentId,
        name: product.name, slug: product.key, sku: product.sku, image: product.images[0] || "",
        price: product.price, currency: product.currency, stock: product.stock, quantity: 1, summary: product.category
      });
      localStorage.setItem("upDownCart", JSON.stringify(cart));
      window.dispatchEvent(new Event("updown:cart-update"));
      setAdded(true);
      setCartMessage(`✓ ${product.name} · ${next} ${next === 1 ? t("pieza", "item") : t("piezas", "items")} ${t("en tu carrito.", "in your cart.")}`);
    } catch { setAdded(false); setCartMessage(t("No fue posible actualizar el carrito.", "Could not update your cart.")); }
  }


  const conditionLabel = product.condition === "new" ? t("Nuevo", "New") : product.condition === "preowned" ? t("Seminuevo", "Pre-owned") : product.condition === "demo" ? t("Demostración", "Demo") : t("Producto", "Product");
  const stockLabel = product.stock <= 0 ? t("Agotado", "Sold out") : product.stock === 1 ? t("Última pieza", "Last one") : product.stock <= 3 ? t("Pocas unidades", "Low stock") : t("Disponible", "In stock");
  const conditionNote = product.condition === "preowned"
    ? t("Seminuevo. Solicita fotos actuales y detalle de desgaste antes de comprar.", "Pre-owned. Ask for current photos and wear details before buying.")
    : product.condition === "demo" ? t("Unidad demostración. Consulta los detalles estéticos.", "Demo unit. Ask about its cosmetic condition.")
    : t("Consulta la condición y detalles actuales de este producto.", "Ask about this item’s current condition and details.");
  const specs = product.specifications;
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const valueFrom = (aliases: string[]) => {
    for (const [key, value] of Object.entries(specs)) {
      const normalized = normalize(key);
      if (aliases.some(item => normalized === normalize(item))) {
        if (Array.isArray(value)) return value.filter(v => typeof v === "string" || typeof v === "number").join(" / ");
        if (value != null && ["string", "number"].includes(typeof value)) return String(value).trim();
      }
    }
    return "";
  };
  const configure: Array<{ label: string; value: string }> = [];
  const pushSpec = (label: string, value: string | null | undefined) => { if (value && value.trim()) configure.push({ label, value: value.trim() }); };
  pushSpec(t("Marca", "Brand"), product.brand);
  pushSpec(t("Modelo", "Model"), product.model);
  pushSpec(t("Mano", "Hand"), valueFrom(["hand", "mano", "dexterity", "orientacion"]).replace(/^right$|^rh$/i, t("Diestro", "Right-handed")).replace(/^left$|^lh$/i, t("Zurdo", "Left-handed")));
  pushSpec(t("Ángulo de la cara", "Loft"), valueFrom(["loft", "grados", "degree"]));
  pushSpec(t("Flexibilidad", "Flex"), valueFrom(["flex", "shaft flex", "flexibilidad"]));
  pushSpec(t("Varilla", "Shaft"), valueFrom(["shaft", "varilla", "eje"]));
  pushSpec(t("Empuñadura", "Grip"), valueFrom(["grip", "empunadura"]));
  const usedSpecs = new Set(["brand", "marca", "model", "modelo", "hand", "mano", "dexterity", "orientacion", "loft", "grados", "degree", "flex", "shaft flex", "flexibilidad", "shaft", "varilla", "eje", "grip", "empunadura"]);
  const specLabels: Record<string, string> = {
    "condition score": t("Estado del equipo", "Condition rating"), "condition rating": t("Estado del equipo", "Condition rating"), "size": t("Talla", "Size"),
    "length": t("Longitud", "Length"), "color": "Color", "pieces": t("Piezas", "Pieces"), "year": t("Año", "Year"), "weight": t("Peso", "Weight")
  };
  for (const [key, value] of Object.entries(specs)) {
    const normalized = normalize(key);
    if (usedSpecs.has(normalized) || /image|photo|url|barcode|description|short description|title|summary|body|player profile|recomendado para/i.test(normalized)) continue;
    if (value == null || !["string", "number", "boolean"].includes(typeof value)) continue;
    const readable = String(value).trim();
    if (readable) configure.push({ label: specLabels[normalized] || key.replace(/_/g, " ").replace(/^./, s => s.toUpperCase()), value: readable });
  }
  const shortDescription = product.shortDescription || product.description || t("Consulta con nuestro equipo sobre este producto.", "Ask our team about this product.");
  const hasLongDescription = Boolean(product.shortDescription && product.description && product.shortDescription !== product.description);
  const cartActionName = product.hasVariants && !product.variantId ? t("Selecciona una variante", "Select a variant") : t("Agregar al carrito", "Add to cart");
  const shopUrl = (preview ? "/vista-previa" : "/") + (affiliate?.code ? "?ref=" + encodeURIComponent(affiliate.code) : "");
  function internalLink(path: string) {
    const url=new URL(path, "https://upndowncabo.com");
    if(affiliate?.code)url.searchParams.set("ref",affiliate.code);
    return url.pathname+url.search+url.hash;
  }
  const catalogHref=internalLink(returnCatalogUrl || (preview?"/vista-previa":"/"));
  const navHref=(section: string) => internalLink((preview?"/vista-previa":"/")+"#"+section);
  const cartHref=internalLink((preview?"/vista-previa":"/")+"?cart=1#udsCatalog");
  const navigationItems=[
    {name:t("TIENDA", "SHOP"),target:"udsCatalog"},
    {name:t("CATEGORÍAS", "CATEGORIES"),target:"udsCategories"},
    {name:t("SERVICIOS", "SERVICES"),target:"udsServices"},
    {name:t("CLASES", "LESSONS"),target:"udsGolfClasses"},
    {name:t("CAMPOS DE GOLF", "GOLF COURSES"),target:"udsCourses"},
    {name:t("NOTICIAS", "NEWS"),target:"udsJournal"},
  ];
  const closeOnNav=()=>{setMobileMenuOpen(false);setSearchOpen(false);};
  function submitProductSearch(event: React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    const value=searchTerm.trim();
    if(!value)return;
    const url=new URL(preview?"/vista-previa":"/","https://upndowncabo.com");
    url.searchParams.set("q",value.slice(0,140));
    if(affiliate?.code)url.searchParams.set("ref",affiliate.code);
    url.hash="udsCatalog";
    window.location.assign(url.pathname+url.search+url.hash);
  }
  const galleryCount = Math.max(1, product.images.length);
  const galleryImage = product.images[active] || "/api/storefront/default-background";
  const movePhoto = (delta: number) => setActive(current => (current + delta + galleryCount) % galleryCount);

  return <main className="ud-product-page" lang={language}>
    <header className="ud-product-header">
      <div className="ud-product-navrow">
      <a href={catalogHref} className="ud-product-brand" aria-label={t("Volver a UP AND DOWN", "Back to UP AND DOWN")}>
        <span className="ud-product-symbol" aria-hidden="true"><svg viewBox="0 0 841.89 292.21" aria-hidden="true" focusable="false">
            <path d="M487.69,0c2.11,0,4.84.51,7.24.67,19.23,1.24,37.18,3.93,54.09,14.38l19.95,12.32c7.23,4.47,14.2,8.69,21.96,12.09,10.35,4.66,21.08,6.28,32.42,6.4l23.96.23-19.01,16.47c-3.62,3.13-7.52,5.51-11.66,7.98-17.32,10.34-35.07,8.55-54.04,3.73s-38.9-5.76-58.5-2.1c-7.43,1.39-14.49,2.98-21.75,5.63v131.14s54.16,17.53,54.16,17.53l68.64,21.12c13.32,3.67,26.34,6.32,39.98,8.62,57.26,9.69,111.58,7.83,166.77-10.79,2.46-.83,4.53,2.25,4.66,3.89.2,2.48-1.01,4.22-3.46,5.14-56.31,21.08-117.16,27.27-176.73,17.8-26.3-4.18-52.32-10.57-77.62-18.8l-91.08-29.62c-12.62-4.11-25.15-7.06-38.06-10.03-35.81-8.22-72.32-10.61-109.03-7.48-32.44,2.77-64.62,8.14-96.1,16.49l-128.11,34c-16.24,4.31-32.54,7.18-49.17,8.54l-14.51,1.18c-2.24.18-3.66-2.82-3.67-4.56s1.04-4.35,3.29-4.61c20.48-2.39,40.47-5.84,60.49-10.92,9.16-2.33,17.81-4.43,26.85-7.27l92.58-29.06c10.18-3.2,20.07-5.54,30.44-8.07,21.58-5.27,43.17-9.15,65.32-11.77,32.47-3.84,64.88-3.58,97.21.82,9.86,1.34,19.13,2.61,28.74,4.94l36.28,8.8.07-22.1.09-91.09-.14-91.6h17.45Z" fill="currentColor" />
          </svg></span>
        <span>UP AND DOWN<small>CABO · GOLF SHOP</small></span>
      </a>
        <nav className="ud-product-topnav" aria-label={t("Navegación principal", "Main navigation")}>
          {navigationItems.slice(0,3).map(item=><a key={item.target} href={navHref(item.target)} onClick={closeOnNav}>{item.name}</a>)}
          <a className="ud-product-service-icon" href="https://wa.me/526241299870?text=Hola%20Carlos%2C%20quiero%20informaci%C3%B3n%20de%20GHIN" aria-label="USGA GHIN" target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/usga-ghin.png" alt="USGA GHIN"/>
          </a>
          <a className="ud-product-service-icon" href={VS_GOLF_INSTAGRAM} aria-label={t("VS GOLF en Instagram", "VS GOLF on Instagram")} target="_blank" rel="noopener noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={VS_GOLF_LOGO} alt="VS GOLF"/>
          </a>
          {navigationItems.slice(3).map(item=><a key={item.target} href={navHref(item.target)} onClick={closeOnNav}>{item.name}</a>)}
        </nav>
        <div className="ud-product-navtools">
          <button type="button" className="ud-product-icon-btn" aria-label={searchOpen?t("Cerrar búsqueda", "Close search"):t("Buscar productos", "Search products")} aria-expanded={searchOpen} onClick={()=>{setMobileMenuOpen(false);setSearchOpen(v=>!v);}}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>
          </button>
          <a className="ud-product-icon-btn ud-product-cart-link" href={cartHref} aria-label={`${t("Abrir carrito", "Open cart")}, ${cartUnits} ${cartUnits === 1 ? t("artículo", "item") : t("artículos", "items")}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 4h2l2.1 10.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L20 8H6.2"/><circle cx="10" cy="20" r="1.2"/><circle cx="18" cy="20" r="1.2"/></svg>
            {cartUnits>0&&<span>{cartUnits}</span>}
          </a>
          <button type="button" className="ud-product-icon-btn ud-product-menu-toggle" aria-label={t("Abrir menú", "Open menu")} aria-expanded={mobileMenuOpen} onClick={()=>{setSearchOpen(false);setMobileMenuOpen(v=>!v);}}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
          </button>
        </div>
      </div>
      {searchOpen&&<form className="ud-product-searchbar" role="search" onSubmit={submitProductSearch}>
        <label htmlFor="ud-product-search-input">{t("Busca otra pieza o equipo de golf", "Find more golf equipment")}</label>
        <div className="ud-product-search-field">
          <input id="ud-product-search-input" autoFocus type="search" value={searchTerm} placeholder={t("Buscar marca, modelo, categoría...", "Search by brand, model or category…")} onChange={e=>setSearchTerm(e.target.value)} maxLength={140}/>
          <button type="submit" disabled={!searchTerm.trim()}>{t("Buscar", "Search")}</button>
        </div>
      </form>}
      {mobileMenuOpen&&<nav className="ud-product-mobile-menu" aria-label={t("Menú de producto", "Product menu")}>
        {navigationItems.map(item=><a key={item.target} href={navHref(item.target)} onClick={closeOnNav}>{item.name}</a>)}
        <a href="https://wa.me/526241299870?text=Hola%20Carlos%2C%20quiero%20informaci%C3%B3n%20de%20GHIN" target="_blank" rel="noopener noreferrer">USGA GHIN</a>
        <a href={VS_GOLF_INSTAGRAM} target="_blank" rel="noopener noreferrer">VS GOLF</a>
      </nav>}
    </header>
    <div className="ud-product-container">
      <nav className="ud-product-breadcrumb" aria-label={t("Volver al catálogo", "Back to the catalog")}>
        <a href={catalogHref} className="ud-product-return-link">{t("← Volver a la tienda", "← Back to the shop")}</a>
      </nav>
      <article className="ud-product-sheet">
        <section className="ud-product-gallery" aria-label={t("Fotografías del producto", "Product photos")}>
          <div className="ud-product-main-image">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={galleryImage} alt={product.name + t(" · imagen ", " · photo ") + (active + 1)} fetchPriority="high" decoding="async" loading="eager" onError={e=>{if(!e.currentTarget.src.endsWith("/api/storefront/default-background"))e.currentTarget.src="/api/storefront/default-background";}} />
            {galleryCount > 1 && <>
              <button className="ud-photo-control is-prev" type="button" onClick={() => movePhoto(-1)} aria-label={t("Fotografía anterior", "Previous photo")}>‹</button>
              <button className="ud-photo-control is-next" type="button" onClick={() => movePhoto(1)} aria-label={t("Fotografía siguiente", "Next photo")}>›</button>
            </>}
            <button className="ud-photo-expand" type="button" onClick={() => setZoomed(true)} aria-label={t("Ampliar fotografía", "Enlarge photo")}>⛶</button>
            <span className="ud-photo-count">{active + 1}/{galleryCount}</span>
          </div>
        </section>
        <section className="ud-product-copy">
          <div className="ud-product-eyebrow"><span>{product.category || product.brand || "Golf"} · {conditionLabel}</span><span className={product.stock <= 0 ? "ud-status-badge is-sold" : "ud-status-badge"}>{stockLabel}</span></div>
          <h1>{product.name}</h1>
          <div className="ud-product-price">
            <strong>{amount(product.price, product.currency)}</strong>
            {Boolean(product.campaignPercent) && <span className="ud-product-campaign-badge">-{product.campaignPercent}%</span>}
            {product.comparePrice != null && <del>{amount(product.comparePrice, product.currency)}</del>}
          </div>
          <p className="ud-product-shipping">{t("Envío no incluido", "Shipping not included")}</p>
          {product.hasVariants && !product.variantId && <div className="ud-product-variant-picker">
            <h2 className="ud-product-section-label">{t("Elige tu variante", "Choose a variant")}</h2>
            <div className="ud-product-variant-options">
              {variants.map(v => <a key={v.id} href={productPageUrl(
                (product.name.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0,50) || "producto") + "--v-" + v.id,
                preview, affiliate?.code
              )}>{v.title || t("Variante", "Variant")} · {v.stock > 0 ? v.stock + t(" pza.", " available") : t("Agotado", "Sold out")}</a>)}
            </div>
          </div>}
          <div className="ud-product-actions ud-product-purchase" aria-label={t("Opciones de contacto y compra", "Contact and purchase options")}>
            <a className="ud-product-question" href={contactLink} target="_blank" rel="noopener noreferrer">
              <DetailIcon name="chat"/><span>{t("Preguntar por WhatsApp", "Ask on WhatsApp")}</span><DetailIcon name="arrow"/>
            </a>
            <a className="ud-product-trade" href={tradeLink} target="_blank" rel="noopener noreferrer"><DetailIcon name="trade"/><span>{t("Intercambiar equipo", "Trade in equipment")}</span></a>
            <button className="ud-product-cart" type="button" onClick={addToCart} disabled={product.stock <= 0 || (product.hasVariants && !product.variantId)} title={cartActionName} aria-label={cartActionName}>
              <DetailIcon name="cart"/><span>{t("Agregar al carrito", "Add to cart")}</span>
            </button>
          </div>
          {cartMessage && <p className="ud-product-feedback" role="status">{cartMessage}</p>}
          {added && <a className="ud-product-to-cart" href={catalogHref}>{t("Seguir explorando productos", "Keep shopping")}</a>}
          <div className="ud-product-description">
            <p>{expanded ? product.description : shortDescription}</p>
            {hasLongDescription && <button type="button" onClick={() => setExpanded(value => !value)}>{expanded ? t("Ver menos", "Show less") : t("Ver más", "Show more")}</button>}
          </div>
          <h2 className="ud-product-section-label">{t("Configuración", "Specifications")}</h2>
          <dl className="ud-product-spec-grid">{(configure.length ? configure : [{ label: t("Producto", "Product"), value: product.name }]).map((entry, index) =>
            <div className="ud-product-spec" key={entry.label + index}><dt>{entry.label}</dt><dd>{entry.value}</dd></div>)}
          </dl>
          <h2 className="ud-product-section-label">{t("Condición y disponibilidad", "Condition and availability")}</h2>
          <div className="ud-product-condition">
            <div className="ud-product-condition-row"><strong>{conditionLabel}</strong><span className={product.stock > 0 ? "ud-status-badge" : "ud-status-badge is-sold"}>{stockLabel}</span></div>
            <p>{conditionNote}</p>
          </div>
          <div className="ud-product-advisor">
            <small>{t("Asesor de golf", "Golf advisor")}</small>
            <strong>{affiliate?.seller_name || "UP AND DOWN · Los Cabos"}</strong>
          </div>
          <div className="ud-product-sharing" aria-label={t("Compartir este producto", "Share this product")}>
            <p className="ud-product-share-title">{t("Compartir este artículo", "Share this item")}</p>
            <div className="ud-product-share-actions">
              <button type="button" onClick={nativeShare} title={t("Compartir producto", "Share product")}><DetailIcon name="share"/><span>{t("Compartir", "Share")}</span></button>
              <button type="button" onClick={openWhatsAppShare} title={t("Compartir por WhatsApp", "Share via WhatsApp")}><DetailIcon name="chat"/><span>WhatsApp</span></button>
              <button type="button" onClick={copyLink} title={t("Copiar enlace", "Copy link")}><DetailIcon name={copied?"check":"link"}/><span aria-live="polite">{copied?t("Copiado", "Copied"):t("Copiar enlace", "Copy link")}</span></button>
            </div>
          </div>
          <a className="ud-product-visit-link" href={navHref("udsVisit")}>
            <span className="ud-product-visit-icon"><DetailIcon name="pin"/></span>
            <span className="ud-product-visit-copy">{t("¿Prefieres conocer el equipo en persona?", "Prefer to see it in person?")}<strong>{t("Cómo llegar a la tienda", "Get directions")}</strong></span>
            <DetailIcon name="arrow"/>
          </a>
        </section>
      </article>

    </div>
    {zoomed && <div className="ud-product-zoom" role="dialog" aria-modal="true" aria-label={t("Fotografía ampliada", "Enlarged photo")} onClick={() => setZoomed(false)}>
      <button type="button" onClick={() => setZoomed(false)} aria-label={t("Cerrar imagen", "Close photo")}>×</button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={galleryImage} alt={product.name} onClick={event => event.stopPropagation()} />
    </div>}
  </main>;
}
