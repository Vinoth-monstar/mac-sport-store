ALTER TABLE products ADD COLUMN brand TEXT NOT NULL DEFAULT '';

-- Keep existing variant IDs and foreign keys. The original unique size slot is now
-- an opaque legacy key. New uniqueness applies to the sellable size and colour.
ALTER TABLE variants RENAME COLUMN size TO legacy_key;
ALTER TABLE variants ADD COLUMN size TEXT NOT NULL DEFAULT '';
ALTER TABLE variants ADD COLUMN color TEXT NOT NULL DEFAULT '';
ALTER TABLE variants ADD COLUMN sku TEXT NOT NULL DEFAULT '';
UPDATE variants SET size=legacy_key,
  color=coalesce((SELECT color FROM products WHERE id=variants.product_id), ''),
  sku=id;
CREATE UNIQUE INDEX inventory_size_color ON variants(product_id,size,color COLLATE NOCASE);
CREATE UNIQUE INDEX inventory_sku ON variants(sku COLLATE NOCASE);
CREATE INDEX products_brand ON products(brand COLLATE NOCASE);

ALTER TABLE order_items ADD COLUMN product_id TEXT;
ALTER TABLE order_items ADD COLUMN brand TEXT;
ALTER TABLE order_items ADD COLUMN category TEXT;
ALTER TABLE order_items ADD COLUMN color TEXT;
ALTER TABLE order_items ADD COLUMN sku TEXT;
-- A later catalogue edit must not rewrite the dimensions of a completed sale.
CREATE TRIGGER report_order_item_snapshot AFTER INSERT ON order_items BEGIN
  UPDATE order_items SET (product_id,brand,category,color,sku) = (
    SELECT p.id, nullif(p.brand,''), p.category, nullif(v.color,''), v.sku
    FROM variants v JOIN products p ON p.id=v.product_id WHERE v.id=NEW.variant_id
  ) WHERE id=NEW.id;
END;
-- The stable product link and size were available historically, unlike brand and colour.
UPDATE order_items SET product_id=(SELECT product_id FROM variants WHERE id=order_items.variant_id);

ALTER TABLE orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN refunded_at TEXT;
ALTER TABLE orders ADD COLUMN refunded_amount INTEGER CHECK(refunded_amount IS NULL OR refunded_amount >= 0);
-- The pre-existing refund workflow only processed verified full refunds.
UPDATE orders SET refunded_amount=total,
  refunded_at=(SELECT min(created_at) FROM order_events WHERE order_id=orders.id AND status='refunded')
WHERE refund_state='processed';
CREATE TRIGGER report_record_refund AFTER UPDATE OF refund_state ON orders
WHEN NEW.refund_state='processed' AND OLD.refund_state<>'processed' AND NEW.is_sample=0 BEGIN
  UPDATE orders SET refunded_at=coalesce(NEW.refunded_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    refunded_amount=coalesce(NEW.refunded_amount,NEW.total)
  WHERE id=NEW.id;
END;
CREATE INDEX orders_report_created ON orders(created_at) WHERE is_sample=0;
CREATE INDEX orders_report_paid ON orders(paid_at) WHERE is_sample=0;
CREATE INDEX orders_report_refunded ON orders(refunded_at) WHERE is_sample=0;
CREATE INDEX stock_changes_report_date ON stock_changes(created_at);
CREATE TRIGGER report_return_request AFTER UPDATE OF request_type ON orders
WHEN NEW.request_type='return' AND OLD.request_type<>'return' AND NEW.is_sample=0 BEGIN
  INSERT INTO order_events(order_id,status,created_at) VALUES
    (NEW.id,'return_requested',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
CREATE INDEX order_events_report ON order_events(status,created_at,order_id);
