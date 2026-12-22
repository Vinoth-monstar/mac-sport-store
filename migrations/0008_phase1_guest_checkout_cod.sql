-- Guest credentials are stored as a hash and never included in order views.
ALTER TABLE orders ADD COLUMN guest_key_hash TEXT;
ALTER TABLE orders ADD COLUMN guest_cart_owner TEXT;
CREATE UNIQUE INDEX one_pending_order_per_guest ON orders(guest_key_hash) WHERE status='pending' AND is_sample=0 AND guest_key_hash IS NOT NULL;
CREATE INDEX pending_guest_cart ON orders(guest_cart_owner) WHERE status='pending' AND guest_cart_owner IS NOT NULL;

DROP TRIGGER validate_pending_order;
CREATE TRIGGER validate_pending_order BEFORE INSERT ON orders WHEN NEW.status='pending' AND NEW.is_sample=0 BEGIN
 SELECT CASE WHEN ((NEW.user_id IS NULL AND (NEW.guest_key_hash IS NULL OR length(NEW.guest_key_hash)!=64 OR NEW.guest_cart_owner IS NULL OR substr(NEW.guest_cart_owner,1,6)!='guest:')) OR (NEW.user_id IS NOT NULL AND (NEW.guest_key_hash IS NOT NULL OR NEW.guest_cart_owner IS NOT NULL))) OR NEW.stock_state!='reserved' OR json_valid(NEW.items_json)=0 THEN RAISE(ABORT,'Invalid order') END;
 SELECT CASE WHEN (NEW.user_id IS NULL OR NEW.payment_provider='cod') AND EXISTS(
   SELECT 1 FROM json_each(NEW.items_json) j WHERE NOT EXISTS (
     SELECT 1 FROM cart_items c WHERE c.user_id=coalesce(NEW.user_id,NEW.guest_cart_owner) AND c.variant_id=json_extract(j.value,'$.variantId') AND c.quantity=json_extract(j.value,'$.quantity')
   )
 ) THEN RAISE(ABORT,'Guest cart changed') END;
 SELECT CASE WHEN NEW.payment_provider='cod' AND (NEW.payment_method!='cod' OR NOT EXISTS(
   SELECT 1 FROM store_settings s, json_each(s.value,'$.codPostcodes') p
   WHERE s.key='store' AND json_extract(s.value,'$.codEnabled')=1 AND json_extract(s.value,'$.policiesApproved')=1
     AND p.value=NEW.postcode AND (coalesce(json_extract(s.value,'$.codMaxTotal'),0)=0 OR NEW.total<=json_extract(s.value,'$.codMaxTotal'))
 )) THEN RAISE(ABORT,'COD is unavailable') END;
 SELECT CASE WHEN json_array_length(NEW.items_json)=0 THEN RAISE(ABORT,'Empty order') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.items_json) j LEFT JOIN variants v ON v.id=json_extract(j.value,'$.variantId') LEFT JOIN products p ON p.id=v.product_id WHERE v.id IS NULL OR p.active!=1 OR json_extract(j.value,'$.quantity') NOT BETWEEN 1 AND 10 OR json_type(j.value,'$.quantity')!='integer' OR json_extract(j.value,'$.price')!=p.price OR v.stock<json_extract(j.value,'$.quantity')) THEN RAISE(ABORT,'Stock or price changed') END;
 SELECT CASE WHEN (SELECT count(*) FROM json_each(NEW.items_json))!=(SELECT count(DISTINCT json_extract(value,'$.variantId')) FROM json_each(NEW.items_json)) THEN RAISE(ABORT,'Duplicate size') END;
 SELECT CASE WHEN NEW.coupon_code='' AND NEW.discount!=0 THEN RAISE(ABORT,'Invalid discount') END;
 SELECT CASE WHEN NEW.coupon_code!='' AND NOT EXISTS(SELECT 1 FROM coupons c WHERE c.code=NEW.coupon_code AND c.active=1 AND (c.ends_at='' OR c.ends_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')) AND (c.max_uses=0 OR c.used<c.max_uses) AND c.minimum<=(SELECT sum(json_extract(value,'$.price')*json_extract(value,'$.quantity')) FROM json_each(NEW.items_json)) AND NEW.discount=min((SELECT sum(json_extract(value,'$.price')*json_extract(value,'$.quantity')) FROM json_each(NEW.items_json)),CASE WHEN c.kind='fixed' THEN c.value ELSE CAST((SELECT sum(json_extract(value,'$.price')*json_extract(value,'$.quantity')) FROM json_each(NEW.items_json))*c.value/100 AS INTEGER) END)) THEN RAISE(ABORT,'Coupon changed') END;
 SELECT CASE WHEN NEW.total!=NEW.shipping-NEW.discount+(SELECT sum(json_extract(value,'$.price')*json_extract(value,'$.quantity')) FROM json_each(NEW.items_json)) OR NEW.shipping!=CASE WHEN (SELECT sum(json_extract(value,'$.price')*json_extract(value,'$.quantity')) FROM json_each(NEW.items_json))-NEW.discount>=coalesce((SELECT json_extract(value,'$.freeShippingAt') FROM store_settings WHERE key='store'),99900) THEN 0 ELSE coalesce((SELECT json_extract(value,'$.shippingFlat') FROM store_settings WHERE key='store'),6900) END THEN RAISE(ABORT,'Invalid total') END;
END;

DROP TRIGGER order_created_event;
CREATE TRIGGER order_created_event AFTER INSERT ON orders WHEN NEW.status<>'pending' AND NEW.is_sample=0 BEGIN
 INSERT INTO order_events(order_id,status,created_at) VALUES(NEW.id,NEW.status,NEW.created_at);
END;
DROP TRIGGER reserve_pending_order;
CREATE TRIGGER IF NOT EXISTS reserve_pending_order AFTER INSERT ON orders WHEN NEW.status='pending' AND NEW.is_sample=0 BEGIN
 INSERT INTO order_events(order_id,status,created_at) VALUES(NEW.id,NEW.status,NEW.created_at);
 UPDATE variants SET stock=stock-(SELECT json_extract(value,'$.quantity') FROM json_each(NEW.items_json) WHERE json_extract(value,'$.variantId')=variants.id) WHERE id IN(SELECT json_extract(value,'$.variantId') FROM json_each(NEW.items_json));
 INSERT INTO order_items(id,order_id,variant_id,product_name,size,image,price,quantity) SELECT NEW.id||':'||json_extract(value,'$.variantId'),NEW.id,json_extract(value,'$.variantId'),json_extract(value,'$.name'),json_extract(value,'$.size'),json_extract(value,'$.image'),json_extract(value,'$.price'),json_extract(value,'$.quantity') FROM json_each(NEW.items_json);
 UPDATE orders SET status='processing',stock_state='sold',payment_state='awaiting_collection' WHERE id=NEW.id AND NEW.payment_provider='cod';
END;

DROP TRIGGER complete_paid_order;
CREATE TRIGGER complete_paid_order AFTER UPDATE OF status ON orders WHEN OLD.status='pending' AND NEW.status='paid' AND NEW.is_sample=0 BEGIN
 UPDATE orders SET stock_state='sold',paid_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),payment_state='paid' WHERE id=NEW.id;
 -- Delete fully purchased rows BEFORE decrement: quantity=0 violates the original cart constraint.
 DELETE FROM cart_items WHERE user_id=coalesce(NEW.user_id, NEW.guest_cart_owner) AND quantity<=(SELECT quantity FROM order_items WHERE order_id=NEW.id AND variant_id=cart_items.variant_id);
 UPDATE cart_items SET quantity=quantity-(SELECT quantity FROM order_items WHERE order_id=NEW.id AND variant_id=cart_items.variant_id) WHERE user_id=coalesce(NEW.user_id, NEW.guest_cart_owner) AND variant_id IN(SELECT variant_id FROM order_items WHERE order_id=NEW.id);
 INSERT OR IGNORE INTO order_notifications(id,order_id,event,state,created_at) VALUES(NEW.id||':paid',NEW.id,'paid','queued',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;

-- COD reserves and consumes stock in one insert, but revenue is recorded only
-- after staff confirm collection with delivery.
CREATE TRIGGER complete_cod_order AFTER UPDATE OF status ON orders
WHEN OLD.status='pending' AND NEW.status='processing' AND NEW.payment_provider='cod' AND NEW.is_sample=0 BEGIN
 DELETE FROM cart_items WHERE user_id=coalesce(NEW.user_id,NEW.guest_cart_owner) AND quantity<=(SELECT quantity FROM order_items WHERE order_id=NEW.id AND variant_id=cart_items.variant_id);
 UPDATE cart_items SET quantity=quantity-(SELECT quantity FROM order_items WHERE order_id=NEW.id AND variant_id=cart_items.variant_id)
  WHERE user_id=coalesce(NEW.user_id,NEW.guest_cart_owner) AND variant_id IN(SELECT variant_id FROM order_items WHERE order_id=NEW.id);
 INSERT OR IGNORE INTO order_notifications(id,order_id,event,state,created_at) VALUES(NEW.id||':confirmed',NEW.id,'confirmed','queued',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
CREATE TRIGGER reject_uncollected_cod_delivery BEFORE UPDATE OF status ON orders
WHEN NEW.status='delivered' AND OLD.status<>'delivered' AND NEW.payment_provider='cod' AND NEW.is_sample=0 AND (NEW.paid_at IS NULL OR NEW.payment_state<>'paid') BEGIN
 SELECT RAISE(ABORT,'COD payment collection must be confirmed');
END;
CREATE TRIGGER release_cancelled_cod AFTER UPDATE OF status ON orders
WHEN OLD.status='processing' AND NEW.status='cancelled' AND OLD.payment_provider='cod' AND OLD.stock_state='sold' AND OLD.paid_at IS NULL AND NEW.is_sample=0 BEGIN
 UPDATE variants SET stock=stock+(SELECT quantity FROM order_items WHERE order_id=NEW.id AND variant_id=variants.id)
  WHERE id IN(SELECT variant_id FROM order_items WHERE order_id=NEW.id);
 UPDATE orders SET stock_state='released',payment_state='cancelled_before_payment' WHERE id=NEW.id;
 UPDATE coupons SET used=max(0,used-1) WHERE code=NEW.coupon_code AND NEW.coupon_code<>'';
END;
DROP TRIGGER notify_fulfillment_update;
CREATE TRIGGER notify_fulfillment_update AFTER UPDATE OF status ON orders
WHEN OLD.status!=NEW.status AND NEW.status IN('processing','shipped','delivered') AND NEW.is_sample=0 AND
 (NEW.paid_at IS NOT NULL OR (NEW.payment_provider='cod' AND NEW.payment_state='awaiting_collection' AND NEW.status='shipped')) BEGIN
 INSERT OR IGNORE INTO order_notifications(id,order_id,event,state,created_at) VALUES(NEW.id||':'||NEW.status,NEW.id,NEW.status,'queued',strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
