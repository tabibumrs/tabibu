export interface Extension {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  category: string;
  required_privilege: string | null;
  status: string;
  is_enabled: boolean;
  auto_update: boolean;
  stop_grace_period: number;
  has_ui: boolean;
  ui_port: number | null;
  ui_path: string | null;
  api_key_id: string | null;
  config: Record<string, string>;
  installed_at: string;
  installed_by: string | null;
  last_updated_at: string | null;
  stopped_at: string | null;
}
