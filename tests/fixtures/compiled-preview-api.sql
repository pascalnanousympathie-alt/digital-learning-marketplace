-- Local synthetic fixtures only. These attestations do not describe a real media file.
INSERT INTO users (id,auth_subject,display_name,role) VALUES ('qa-seller','qa-only-subject','QA synthetic seller','member');
INSERT INTO products (id,owner_user_id,title,description,category,price_mga,currency,status) VALUES
('10000000-0000-4000-8000-000000000001','qa-seller','Formation 100% synthétique','Local synthetic integration fixture only','Numérique',5000,'MGA','approved'),
('10000000-0000-4000-8000-000000000002','qa-seller','Pending private fixture','Local fixture not published','Numérique',5000,'MGA','pending'),
('10000000-0000-4000-8000-000000000003','qa-seller','Rejected private fixture','Local fixture rejected','Numérique',5000,'MGA','rejected');
INSERT INTO media_assets (id,product_id,media_type,private_object_key,original_filename,mime_type,byte_size,review_status) VALUES
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','pdf','products/10000000-0000-4000-8000-000000000001/20000000-0000-4000-8000-000000000001.pdf','qa.pdf','application/pdf',8,'pending'),
('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','pdf','products/10000000-0000-4000-8000-000000000001/20000000-0000-4000-8000-000000000002.pdf','qa-private.pdf','application/pdf',99,'pending');
INSERT INTO media_inspections (id,media_id,status) VALUES ('qa-inspection','20000000-0000-4000-8000-000000000001','pending');
UPDATE media_inspections SET status='clean',scanner_name='QA fixture',scanner_version='synthetic',signature_database_version='synthetic',sha256='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',scanned_at='2026-12-12T00:00:00.000Z',bytes_scanned=8,scan_complete=1,limits_exceeded=0 WHERE id='qa-inspection';
UPDATE media_assets SET review_status='approved' WHERE id='20000000-0000-4000-8000-000000000001';
