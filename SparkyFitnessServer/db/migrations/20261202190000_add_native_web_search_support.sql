ALTER TABLE public.ai_service_settings
  ADD COLUMN IF NOT EXISTS supports_native_web_search BOOLEAN NOT NULL DEFAULT FALSE;
