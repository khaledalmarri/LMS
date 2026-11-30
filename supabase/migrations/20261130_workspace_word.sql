-- Allow Word files without changing bucket privacy or ownership policies.
-- Run after 20261112_learning_workspace.sql.
update storage.buckets
set allowed_mime_types = array(
  select distinct mime from unnest(coalesce(allowed_mime_types, array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain', 'text/markdown'
  ]) || array['application/vnd.openxmlformats-officedocument.wordprocessingml.document']) as mime
)
where id = 'learning-files';
