// Pure recommendation scoring. No database access or rendering.
export type SimilarityInput = {
  name: string; brand: string | null; model: string | null; condition: string;
  category: string; categoryId: string | null; price: number; currency: string;
  specifications: Record<string, unknown>; image: boolean; stock: number;
  parentId: string;
};

function norm(value: unknown): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ")
    : "";
}
function spec(p: SimilarityInput, keys: string[]): string {
  const fields = Object.entries(p.specifications || {});
  for (const key of keys) {
    const found = fields.find(([k]) => norm(k).replace(/[ _-]+/g,"") === norm(key).replace(/[ _-]+/g,""));
    const value = norm(found?.[1]);
    if (value && !["n/a","na","no aplica","null","-","sin dato"].includes(value)) return value;
  }
  return "";
}
function hand(p: SimilarityInput): string {
  const s = spec(p, ["hand","handedness","mano","lateralidad"]);
  if (/^(derech[oa]s?|diestro[s]?|right(?:[ -]hand(?:ed)?)?|rh)$/.test(s)) return "right";
  if (/^(izquierd[oa]s?|zurdo[s]?|left(?:[ -]hand(?:ed)?)?|lh)$/.test(s)) return "left";
  return "";
}
function flex(p: SimilarityInput): string {
  const s = spec(p, ["flex","flexibilidad","shaft_flex"]) || norm(p.name).match(/\b(extra stiff|x-stiff|stiff|regular|senior|ladies)\b/)?.[0] || "";
  if (/^(r|regular)$/.test(s)) return "r";
  if (/^(s|stiff)$/.test(s)) return "s";
  if (/^(x|xs|x[ -]?stiff|extra stiff)$/.test(s)) return "x";
  if (/^(a|senior|amateur)$/.test(s)) return "a";
  if (/^(l|ladies|lady|dama)$/.test(s)) return "l";
  return s;
}
function loft(p: SimilarityInput): number | null {
  const explicit = spec(p, ["loft","angulo","angle"]);
  const combined = spec(p, ["number_loft","configuration","configuracion"]);
  const degree = (explicit || combined).match(/(\d{1,2}(?:[.,]\d+)?)\s*(?:°|deg\b|grados?\b)/) || norm(p.name).match(/(\d{1,2}(?:[.,]\d+)?)\s*°/);
  const raw = degree?.[1] || (/^\d{1,2}(?:[.,]\d+)?$/.test(explicit) ? explicit : "");
  const n = Number(raw.replace(",", "."));
  return raw && n >= 4 && n <= 75 ? n : null;
}
function gender(p: SimilarityInput): string {
  const s = spec(p, ["genero","gender","sexo"]);
  if (/^(hombre|men|male|caballero|masculino)$/.test(s)) return "men";
  if (/^(mujer|women|female|dama|femenino)$/.test(s)) return "women";
  if (/^(nino|boy|boys)$/.test(s)) return "boy";
  if (/^(nina|girl|girls)$/.test(s)) return "girl";
  return s;
}
function length(p: SimilarityInput): number | null {
  const s=spec(p, ["length","longitud","largo"]);
  const m=s.match(/^(\d{2}(?:[.,]\d+)?)\s*(?:"|in|inch|pulgadas?)?$/);
  const n=m?Number(m[1].replace(",", ".")):0;
  return n>=25&&n<=55?n:null;
}
function equal(a: string,b: string): boolean { return !!a && !!b && a===b; }

export function scoreRelated(current: SimilarityInput, candidate: SimilarityInput): {score:number; tier:number; priceDistance:number; relation:string} | null {
  // Category is a hard gate, not a score that can be outweighed by brand.
  if (!current.categoryId || current.categoryId !== candidate.categoryId || candidate.stock <= 0 || candidate.price <= 0) return null;
  const cat=norm(current.category);
  const clubs=/driver|madera|wood|hibrid|hybrid|fierro|hierro|iron|wedge|putter|equipos? completos?|sets? completos?|complete sets?/.test(cat);
  const apparel=/ropa|apparel|zapato|shoe|calzado|guante|glove/.test(cat);
  let score=100,tier=0,configurationMatches=0;
  const sameBrand=equal(norm(current.brand),norm(candidate.brand));
  const sameModel=equal(norm(current.model),norm(candidate.model)) && (sameBrand || !norm(current.brand) || !norm(candidate.brand));
  const priceDistance=current.price>0&&norm(current.currency)===norm(candidate.currency)?Math.abs(candidate.price-current.price)/current.price:Number.POSITIVE_INFINITY;
  const similarPrice=priceDistance<=.25;
  if(clubs){
    const a=hand(current),b=hand(candidate);
    if(equal(a,b)){score+=25;configurationMatches++}
    else if(a&&b)tier+=4;
    else if(a&&!b)tier+=2;
    if(!/putter/.test(cat)){
      const f=flex(current),g=flex(candidate);
      if(equal(f,g)){score+=20;configurationMatches++}
      else if(f&&g)tier+=2;
      else if(f&&!g)tier+=1;
    }
    if(/driver|madera|wood|hibrid|hybrid|wedge/.test(cat)){
      const x=loft(current),y=loft(candidate);
      if(x!==null&&y!==null){
        const delta=Math.abs(x-y);
        if(delta<=.5){score+=15;configurationMatches++}
        else if(delta<=2){score+=8}
      }
    }
    if(/putter/.test(cat)){
      const x=length(current),y=length(candidate);
      if(x!==null&&y!==null&&Math.abs(x-y)<=1){score+=15;configurationMatches++}
      if(equal(spec(current,["type","tipo","configuration"]),spec(candidate,["type","tipo","configuration"]))){score+=15;configurationMatches++}
    }
    if(/fierro|hierro|iron|equipos? completos?|sets? completos?|complete sets?/.test(cat)){
      if(equal(spec(current,["clubs","club_count","configuration"]),spec(candidate,["clubs","club_count","configuration"]))){score+=15;configurationMatches++}
    }
  }
  if(apparel){
    const a=spec(current,["size","talla"]),b=spec(candidate,["size","talla"]);
    if(equal(a,b)){score+=25;configurationMatches++}
    else if(a&&b)tier+=3;
    else if(a&&!b)tier+=1;
    const g=gender(current),h=gender(candidate);
    if(equal(g,h)){score+=20;configurationMatches++}
    else if(g&&h&&g!=="unisex"&&h!=="unisex")tier+=4;
  }
  if(sameModel)score+=20;
  if(similarPrice)score+=15;
  if(sameBrand)score+=10;
  if(equal(norm(current.condition),norm(candidate.condition)))score+=10;
  if(candidate.image)score+=5;
  const relation=configurationMatches>=2&&tier===0?"Configuración similar":sameModel?"Mismo modelo":similarPrice?"Precio similar":sameBrand?"Misma marca":"Misma categoría";
  return {score,tier,priceDistance,relation};
}
