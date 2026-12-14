ALTER TABLE orders ADD COLUMN payment_state TEXT NOT NULL DEFAULT 'unstarted';
ALTER TABLE orders ADD COLUMN stock_state TEXT NOT NULL DEFAULT 'none';
ALTER TABLE orders ADD COLUMN paid_at TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS one_pending_order_per_customer ON orders(user_id) WHERE status='pending' AND is_sample=0;
CREATE UNIQUE INDEX IF NOT EXISTS one_stripe_session_per_order ON orders(stripe_session) WHERE stripe_session IS NOT NULL;
CREATE TABLE IF NOT EXISTS order_notifications (id TEXT PRIMARY KEY, order_id TEXT NOT NULL, event TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'queued', created_at TEXT NOT NULL);
CREATE TRIGGER IF NOT EXISTS validate_pending_order BEFORE INSERT ON orders WHEN NEW.status='pending' AND NEW.is_sample=0 BEGIN
 SELECT CASE WHEN NEW.user_id IS NULL OR NEW.stock_state!='reserved' OR json_valid(NEW.items_json)=0 THEN RAISE(ABORT,'Invalid order') END;
 SELECT CASE WHEN json_array_length(NEW.items_json)=0 THEN RAISE(ABORT,'Empty order') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.items_json) j LEFT JOIN variants v ON v.id=json_extract(j.value,'$.variantId') LEFT JOIN products p ON p.id=v.product_id WHERE v.id IS NULL OR p.active!=1 OR json_extract(j.value,'$.quantity') NOT BETWEEN 1 AND 10 OR json_type(j.value,'$.quantity')!='integer' OR json_extract(j.value,'$.price')!=p.price OR v.stock<json_extract(j.value,'$.quantity')) THEN RAISE(ABORT,'Stock or price changed') END;
 SELECT CASE WHEN (SELECT count(*) FROM json_each(NEW.items_json))!=(SELECT count(DISTINCT json_extract(value,'$.variantId')) FROM json_each(NEW.items_json)) THEN RAISE(ABORT,'Duplicate size') END;
 SELECT CASE WHEN NEW.total != NEW.shipping+(SELECT sum(json_extract(value,'$.price')*json_extract(value,'$.quantity')) FROM json_each(NEW.items_json)) OR NEW.shipping != CASE WHEN (SELECT sum(json_extract(value,'$.price')*json_extract(value,'$.quantity')) FROM json_each(NEW.items_json))>=99900 THEN 0 ELSE 6900 END THEN RAISE(ABORT,'Invalid total') END;
END;
CREATE TRIGGER IF NOT EXISTS reserve_pending_order AFTER INSERT ON orders WHEN NEW.status='pending' AND NEW.is_sample=0 BEGIN
 UPDATE variants SET stock=stock-(SELECT json_extract(value,'$.quantity') FROM json_each(NEW.items_json) WHERE json_extract(value,'$.variantId')=variants.id) WHERE id IN(SELECT json_extract(value,'$.variantId') FROM json_each(NEW.items_json));
 INSERT INTO order_items(id,order_id,variant_id,product_name,size,image,price,quantity) SELECT NEW.id||':'||json_extract(value,'$.variantId'),NEW.id,json_extract(value,'$.variantId'),json_extract(value,'$.name'),json_extract(value,'$.size'),json_extract(value,'$.image'),json_extract(value,'$.price'),json_extract(value,'$.quantity') FROM json_each(NEW.items_json);
END;
CREATE TRIGGER IF NOT EXISTS release_expired_order AFTER UPDATE OF status ON orders WHEN OLD.status='pending' AND NEW.status='expired' AND OLD.stock_state='reserved' AND NEW.is_sample=0 BEGIN
 UPDATE variants SET stock=stock+(SELECT quantity FROM order_items WHERE order_id=NEW.id AND variant_id=variants.id) WHERE id IN(SELECT variant_id FROM order_items WHERE order_id=NEW.id);
 UPDATE orders SET stock_state='released' WHERE id=NEW.id;
END;
CREATE TRIGGER IF NOT EXISTS complete_paid_order AFTER UPDATE OF status ON orders WHEN OLD.status='pending' AND NEW.status='paid' AND NEW.is_sample=0 BEGIN
 UPDATE orders SET stock_state='sold',paid_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),payment_state='paid' WHERE id=NEW.id;
 UPDATE cart_items SET quantity=max(0,quantity-(SELECT quantity FROM order_items WHERE order_id=NEW.id AND variant_id=cart_items.variant_id)) WHERE user_id=NEW.user_id AND variant_id IN(SELECT variant_id FROM order_items WHERE order_id=NEW.id);
 DELETE FROM cart_items WHERE user_id=NEW.user_id AND quantity=0;
 INSERT OR IGNORE INTO order_notifications(id,order_id,event,state,created_at) VALUES(NEW.id||':paid',NEW.id,'paid','queued',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
CREATE TRIGGER IF NOT EXISTS notify_fulfillment_update AFTER UPDATE OF status ON orders WHEN OLD.status!=NEW.status AND NEW.status IN('processing','shipped','delivered') AND NEW.is_sample=0 AND NEW.paid_at IS NOT NULL BEGIN
 INSERT OR IGNORE INTO order_notifications(id,order_id,event,state,created_at) VALUES(NEW.id||':'||NEW.status,NEW.id,NEW.status,'queued',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
