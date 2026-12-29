import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { requirePrimaAccess } from "@/lib/prima-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const itemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.enum(["SOFTDRINK", "TUBE_ICE", "ICE_DRINK", "OTHER"]),
  unit: z.string().trim().min(1).max(32),
  quantity: z.number().int().min(0).max(100000),
  costPrice: z.number().min(0).max(1000000),
  sellingPrice: z.number().min(0).max(1000000),
  reorderLevel: z.number().int().min(0).max(100000).default(5),
}).refine(v => v.sellingPrice >= v.costPrice, { message: "Selling price cannot be lower than cost price." });

const saleSchema = z.object({
  itemId: z.string().uuid(),
  quantity: z.number().int().min(1).max(10000),
  soldAt: z.string().datetime().optional(),
});

export async function GET(request: NextRequest) {
  const denied = requirePrimaAccess(request);
  if (denied) return denied;
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  try {
    const sql = getSql();
    const [items, totals] = await Promise.all([
      sql`SELECT id, name, category, unit, quantity, cost_price, selling_price, reorder_level, updated_at
           FROM micro_store_items ORDER BY category, name`,
      sql`SELECT COALESCE(SUM(revenue),0)::numeric AS revenue,
                  COALESCE(SUM(cost_total),0)::numeric AS puhunan,
                  COALESCE(SUM(profit),0)::numeric AS tubo,
                  COUNT(*)::int AS transaction_count
           FROM micro_store_sales WHERE sold_at >= date_trunc('day', NOW())`,
    ]);
    return NextResponse.json({ items, today: totals[0] });
  } catch {
    return NextResponse.json({ error: "Could not load store data. Apply the PRIMA schema migration." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const denied = requirePrimaAccess(request);
  if (denied) return denied;
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Database is not configured." }, { status: 503 });

  let body: unknown;
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }

  const action = z.discriminatedUnion("action", [
    z.object({ action: z.literal("create_item"), item: itemSchema }),
    z.object({ action: z.literal("record_sale"), sale: saleSchema }),
  ]).safeParse(body);
  if (!action.success) return NextResponse.json({ error: "Invalid inventory or sale payload." }, { status: 400 });

  try {
    const sql = getSql();
    if (action.data.action === "create_item") {
      const item = action.data.item;
      const rows = await sql`
        WITH created AS (
          INSERT INTO micro_store_items (name, category, unit, quantity, cost_price, selling_price, reorder_level)
          VALUES (${item.name}, ${item.category}, ${item.unit}, ${item.quantity},
                  ${item.costPrice}, ${item.sellingPrice}, ${item.reorderLevel})
          RETURNING id, name, category, unit, quantity, cost_price, selling_price, reorder_level
        ), audit AS (
          INSERT INTO prima_audit_events (branch, entity_type, entity_id, event_type, evidence)
          SELECT 'MICRO_STORES', 'inventory_item', id, 'INVENTORY_ITEM_CREATED',
                 ${JSON.stringify({ initial_quantity: item.quantity, source: "operator_input" })}::jsonb
          FROM created RETURNING id
        )
        SELECT created.* FROM created
      `;
      return NextResponse.json({ item: rows[0] }, { status: 201 });
    }

    const sale = action.data.sale;
    const rows = await sql`
      WITH changed AS (
        UPDATE micro_store_items
        SET quantity = quantity - ${sale.quantity}, updated_at = NOW()
        WHERE id = ${sale.itemId}::uuid AND quantity >= ${sale.quantity}
        RETURNING id, name, cost_price, selling_price
      ), recorded AS (
        INSERT INTO micro_store_sales (item_id, item_name, quantity, unit_cost, unit_price, revenue, cost_total, profit, sold_at)
        SELECT id, name, ${sale.quantity}, cost_price, selling_price,
               selling_price * ${sale.quantity}, cost_price * ${sale.quantity},
               (selling_price - cost_price) * ${sale.quantity},
               COALESCE(${sale.soldAt ?? null}::timestamptz, NOW())
        FROM changed
        RETURNING id, item_id, item_name, quantity, revenue, cost_total, profit, sold_at
      ), audit AS (
        INSERT INTO prima_audit_events (branch, entity_type, entity_id, event_type, evidence)
        SELECT 'MICRO_STORES', 'sale', id, 'SALE_RECORDED',
               ${JSON.stringify({ stock_decremented: true, source: "operator_recorded_sale" })}::jsonb
        FROM recorded RETURNING id
      )
      SELECT recorded.*, (SELECT COUNT(*) FROM audit)::int AS audit_written FROM recorded
    `;
    if (!rows.length) return NextResponse.json({ error: "Sale not recorded: item not found or stock is insufficient." }, { status: 409 });
    return NextResponse.json({ sale: rows[0], inventoryUpdated: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Store operation failed. Confirm the PRIMA schema is applied." }, { status: 503 });
  }
}
