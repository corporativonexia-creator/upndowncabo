-- POS: sin topes por rol ni autorización para descuentos manuales.
-- Conserva validaciones de importe, sesión, inventario y pago.
-- Parche estricto sobre la función instalada, sin cambiar su firma ni sus permisos.
do $discount_policy$
declare
  source_sql text := pg_get_functiondef('public.pos_create_sale_v22(text,jsonb,jsonb,numeric,text,uuid)'::regprocedure);
  old_fragment text;
  new_fragment text;
begin
  old_fragment := $old0$  v_max_discount numeric(12,2);$old0$;
  new_fragment := $new0$  v_discount_note text;$new0$;
  if length(source_sql) - length(replace(source_sql,old_fragment,'')) <> length(old_fragment) then
    raise exception 'POS_DISCOUNT_POLICY_VERSION_MISMATCH_0';
  end if;
  source_sql := replace(source_sql,old_fragment,new_fragment);
  old_fragment := $old1$  -- Política inicial de autorización de descuentos.
  if v_employee.role = 'cashier' then
    v_max_discount := 0;
  elsif v_employee.role = 'supervisor' then
    v_max_discount := round(v_subtotal * 0.10,2);
  elsif v_employee.role = 'pos_admin' then
    v_max_discount := round(v_subtotal * 0.25,2);
  else
    raise exception 'INVALID_POS_ROLE';
  end if;

  if v_authorization_discount > v_max_discount then
    if p_promo_approval_token is null then
      raise exception 'PROMOTION_ADMIN_APPROVAL_REQUIRED:MAX=%',v_max_discount;
    end if;
    select a.approved_by,a.reason into v_approved_by,v_approval_reason
    from public.pos21_promotion_approvals a
    where a.token=p_promo_approval_token
      and a.cashier_employee_id=v_employee.id
      and a.items=p_items
      and a.approved_discount >= v_authorization_discount
      and a.expires_at > now()
      and a.consumed_sale_id is null
    for update;
    if not found then raise exception 'INVALID_OR_EXPIRED_PROMOTION_APPROVAL'; end if;
  end if;

$old1$;
  new_fragment := $new1$  -- Descuentos manuales sin topes por rol ni aprobación administrativa.
  if v_employee.role not in ('cashier','supervisor','pos_admin') then
    raise exception 'INVALID_POS_ROLE';
  end if;

  if v_authorization_discount > 0 then
    v_discount_note := nullif(btrim(p_items #>> '{0,discount_note}'), '');
    -- Compatibilidad durante el despliegue: un token anterior ya emitido
    -- puede aportar su motivo; el cliente nuevo nunca necesita dicho token.
    if v_discount_note is null and p_promo_approval_token is not null then
      select a.approved_by, a.reason into v_approved_by,v_approval_reason
      from public.pos21_promotion_approvals a
      where a.token=p_promo_approval_token
        and a.cashier_employee_id=v_employee.id
        and a.items=p_items
        and a.approved_discount >= v_authorization_discount
        and a.expires_at > now()
        and a.consumed_sale_id is null
      for update;
      if found then v_discount_note := nullif(btrim(v_approval_reason),''); end if;
    end if;
    if v_discount_note is null or v_discount_note !~ '[^[:space:]]' then
      raise exception 'DISCOUNT_NOTE_REQUIRED';
    end if;
  end if;

$new1$;
  if length(source_sql) - length(replace(source_sql,old_fragment,'')) <> length(old_fragment) then
    raise exception 'POS_DISCOUNT_POLICY_VERSION_MISMATCH_1';
  end if;
  source_sql := replace(source_sql,old_fragment,new_fragment);
  old_fragment := $old2$    nullif(btrim(coalesce(p_notes,'')),''),$old2$;
  new_fragment := $new2$    nullif(concat_ws(E'\n', nullif(btrim(coalesce(p_notes,'')),''), case when v_discount_note is not null then 'Descuento: ' || v_discount_note end),''),$new2$;
  if length(source_sql) - length(replace(source_sql,old_fragment,'')) <> length(old_fragment) then
    raise exception 'POS_DISCOUNT_POLICY_VERSION_MISMATCH_2';
  end if;
  source_sql := replace(source_sql,old_fragment,new_fragment);
  old_fragment := $old3$      'promotion_approval_reason',v_approval_reason,$old3$;
  new_fragment := $new3$      'promotion_approval_reason',v_approval_reason,
      'discount_note',v_discount_note,$new3$;
  if length(source_sql) - length(replace(source_sql,old_fragment,'')) <> length(old_fragment) then
    raise exception 'POS_DISCOUNT_POLICY_VERSION_MISMATCH_3';
  end if;
  source_sql := replace(source_sql,old_fragment,new_fragment);
  execute source_sql;
end;
$discount_policy$;
