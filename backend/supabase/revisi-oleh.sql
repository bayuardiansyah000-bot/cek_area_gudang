alter table public.log_inspeksi add column if not exists app_revised_by text;

create or replace view public.v_log_groups with (security_barrier = true) as
with master_items as (
  select id_item, min(label) as label
  from public.master_checklist
  group by id_item
),
group_rows as (
  select
    l.id_log,
    l.id_sesi,
    l.section,
    l.floor,
    (array_agg(l.app_area order by l.id))[1] as area,
    (array_agg(l.nama_petugas order by l.id))[1] as officer,
    (array_agg(coalesce(l.app_note, l.catatan, '') order by l.id))[1] as note,
    min(l."timestamp") as group_time,
    min(l.shift) as shift,
    max(l.app_revised_at) as revised_at,
    max(l.app_revised_by) as revised_by,
    max(l.app_revision_count) as revision_count
  from public.log_inspeksi l
  group by l.id_log, l.id_sesi, l.section, l.floor
),
with_items as (
  select
    g.*,
    i.items
  from group_rows g
  left join lateral (
    select jsonb_agg(s.obj order by s.rn) as items
    from (
      select
        row_number() over (order by l.id) as rn,
        jsonb_build_object(
          'id', l.id_item,
          'label', coalesce(
            mi.label,
            concat_ws(' · ', nullif(l.lokasi_ruko, ''), nullif(l.sub_area, ''), l.nama_pengecekan),
            l.id_item
          ),
          'val', l.hasil_cek,
          'photo', l.app_photo_json,
          'area', coalesce(l.app_area, ''),
          'officer', coalesce(l.nama_petugas, ''),
          'note', coalesce(l.app_note, l.catatan, ''),
          'time', to_char(l."timestamp" at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
          'repairs', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'id', p.id::text,
                'idSesi', coalesce(p.id_sesi::text, ''),
                'logId', p.log_id,
                'section', p.section,
                'floor', p.floor,
                'itemId', p.item_id,
                'time', to_char(p.waktu_perbaikan at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                'officer', p.petugas,
                'note', p.catatan,
                'photo', p.foto_json,
                'logOkId', coalesce(nullif(p.log_ok_id, ''), next_ok.id_log, ''),
                'createdAt', to_char(p.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
              )
              order by p.waktu_perbaikan, p.created_at
            )
            from public.perbaikan p
            where p.log_id = l.id_log and p.item_id = l.id_item
          ), '[]'::jsonb),
          'repairCount', (
            select count(*) from public.perbaikan p
            where p.log_id = l.id_log and p.item_id = l.id_item
          ),
          'lastRepairAt', coalesce((
            select to_char(max(p.waktu_perbaikan) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
            from public.perbaikan p
            where p.log_id = l.id_log and p.item_id = l.id_item
          ), ''),
          'repairStatus', case
            when exists (
              select 1 from public.perbaikan p
              where p.log_id = l.id_log and p.item_id = l.id_item
            ) then 'SELESAI'
            when l.hasil_cek = 'NG' then 'OPEN'
            else ''
          end
        ) as obj
      from public.log_inspeksi l
      left join master_items mi on mi.id_item = l.id_item
      left join lateral (
        select l2.id_log
        from public.log_inspeksi l2
        where l2.section = l.section
          and l2.floor = l.floor
          and l2.id_item = l.id_item
          and l2.hasil_cek = 'OK'
          and l2."timestamp" > l."timestamp"
        order by l2."timestamp"
        limit 1
      ) next_ok on true
      where l.id_log = g.id_log
    ) s
  ) i on true
),
final as (
  select
    w.id_log as id,
    w.section,
    w.floor,
    coalesce(w.area, '') as area,
    coalesce(w.officer, '') as officer,
    coalesce(w.note, '') as note,
    coalesce(w.items, '[]'::jsonb) as items,
    coalesce(jsonb_path_query_array(coalesce(w.items, '[]'::jsonb), '$[*] ? (@.val == "NG").label'), '[]'::jsonb) as ng_items,
    to_char(w.group_time at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as time,
    case when w.revised_at is null then null
      else to_char(w.revised_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    end as revised_at,
    coalesce(w.revision_count, 0) as revision_count,
    coalesce(w.shift, 'Shift 1') as shift,
    w.revised_by
  from with_items w
)
select
  id,
  section,
  floor,
  area,
  officer,
  note,
  items,
  (jsonb_array_length(ng_items) > 0) as "hasIssue",
  jsonb_array_length(ng_items) as "ngCount",
  ng_items as "ngItems",
  time,
  revised_at as "revisedAt",
  revision_count as "revisionCount",
  shift,
  revised_by as "revisedBy"
from final
order by time desc;
