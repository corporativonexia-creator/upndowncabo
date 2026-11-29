import { requireRole } from "@/lib/auth/require-role";
import { createAdminClient } from "@/lib/supabase/admin";
import { readOnline } from "@/lib/storefront/availability";
import { redirect } from "next/navigation";

const path = "/admin/estado-tienda";
async function change(form: FormData) {
  "use server";
  await requireRole("admin", path);
  const value = form.get("online");
  if (value !== "true" && value !== "false") return;
  const result = await createAdminClient().from("storefront_availability").update({ online: value === "true" }).eq("id", true).select("online").single();
  redirect(result.error ? path + "?error=1" : path);
}
export default async function Availability({searchParams}: {searchParams: Promise<{error?:string}>}) {
  await requireRole("admin", path);
  const online = await readOnline().catch(() => null);
  return <main style={{padding:"clamp(20px,5vw,60px)", color:"#153e34"}}>
    <h1>Estado de la tienda</h1>
    <p>Estado público: <strong>{online === null ? "No disponible" : online ? "En línea" : "En mantenimiento"}</strong></p>
    <p>En mantenimiento, los visitantes ven un aviso temporal. El POS, el admin y la vista previa privada siguen disponibles.</p>
    {(await searchParams).error && <p role="alert">No se pudo guardar el cambio. Intenta de nuevo.</p>}
    {online !== null && <form action={change}><input type="hidden" name="online" value={String(!online)} /><button role="switch" aria-label="Tienda en línea" aria-checked={online} style={{padding:"12px 20px",cursor:"pointer"}}>{online ? "Poner en mantenimiento" : "Abrir tienda al público"}</button></form>}
    <p>Los cambios se reflejan en unos segundos. <a href="/vista-previa">Abrir vista previa privada</a></p>
  </main>;
}
