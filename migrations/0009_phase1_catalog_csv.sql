-- A single insert into this write-only view creates products and their variants
-- atomically, including on MonstarX's SQLite proxy. Imported products start inactive.
CREATE VIEW catalog_csv_import AS SELECT CAST(NULL AS TEXT) AS payload WHERE 0;
CREATE TRIGGER apply_catalog_csv_import INSTEAD OF INSERT ON catalog_csv_import BEGIN
  INSERT INTO products(id,slug,name,brand,category,audience,description,price,compare_price,image,color,active,created_at)
  SELECT json_extract(value,'$.id'),json_extract(value,'$.slug'),json_extract(value,'$.name'),json_extract(value,'$.brand'),
    json_extract(value,'$.category'),json_extract(value,'$.audience'),json_extract(value,'$.description'),json_extract(value,'$.price'),
    json_extract(value,'$.comparePrice'),json_extract(value,'$.image'),json_extract(value,'$.color'),0,strftime('%Y-%m-%dT%H:%M:%fZ','now')
  FROM json_each(NEW.payload);
  INSERT INTO variants(id,product_id,legacy_key,size,color,sku,stock)
  SELECT json_extract(v.value,'$.id'),json_extract(p.value,'$.id'),json_extract(v.value,'$.id'),json_extract(v.value,'$.size'),
    json_extract(v.value,'$.color'),json_extract(v.value,'$.sku'),json_extract(v.value,'$.stock')
  FROM json_each(NEW.payload) p CROSS JOIN json_each(p.value,'$.variants') v;
END;
