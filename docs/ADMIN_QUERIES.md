# Admin Dashboard Queries

The dashboard uses `supabase/functions/admin` for authenticated operations.

## List Inquiries

```http
GET /functions/v1/admin?resource=contacts&search=app&status=pending&limit=50
Authorization: Bearer <access_token>
apikey: <anon_key>
```

## Update Inquiry Status

```http
PATCH /functions/v1/admin?resource=contacts
Authorization: Bearer <access_token>
apikey: <anon_key>
Content-Type: application/json

{
  "id": "contact-uuid",
  "status": "contacted"
}
```

## Delete Inquiry

```http
DELETE /functions/v1/admin?resource=contacts&id=contact-uuid
Authorization: Bearer <access_token>
apikey: <anon_key>
```

## Read Analytics

```http
GET /functions/v1/admin?resource=analytics&limit=100
Authorization: Bearer <access_token>
apikey: <anon_key>
```

## Direct SQL for Internal Reporting

```sql
select status, count(*) as total
from public.contacts
group by status
order by status;
```

```sql
select event_type, count(*) as total
from public.analytics
where created_at >= now() - interval '30 days'
group by event_type
order by total desc;
```

```sql
select date_trunc('day', created_at) as day, count(*) as page_views
from public.analytics
where event_type = 'page_view'
group by day
order by day desc;
```
