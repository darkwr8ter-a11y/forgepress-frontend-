export type UserRole = "customer" | "admin";

export type OrderStatus =
  | "QUOTE"
  | "ORDER"
  | "ARTWORK"
  | "PROOF"
  | "PRODUCTION"
  | "COMPLETED";

export const PIPELINE_STAGES: OrderStatus[] = [
  "QUOTE",
  "ORDER",
  "ARTWORK",
  "PROOF",
  "PRODUCTION",
  "COMPLETED",
];

export interface Division {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  tagline: string;
  description: string;
  icon_key: string;
  accent_hex: string;
  sort_order: number;
  hero_specs: string[];
  products?: Product[];
}

export interface MaterialOption {
  id: string;
  name: string;
  code: string;
  finish: string;
  multiplier: number;
  description: string;
}

export interface SizePreset {
  label: string;
  widthMm: number;
  heightMm: number;
}

export interface VolumeTier {
  minQty: number;
  discountPct: number;
  label: string;
}

export interface PlaceholderFittingRules {
  id: string;
  key: string;
  label: string;
  type: "text" | "image";
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  defaultText?: string;
  fontFamily: string;
  fontSizePt: number;
  minFontSizePt: number;
  maxFontSizePt: number;
  trackingEm: number;
  minTrackingEm: number;
  shrinkToFit: boolean;
  align: "left" | "center" | "right";
  color: string;
  bold?: boolean;
  uppercase?: boolean;
  csvColumn?: string;
}

export interface ProductTemplate {
  id: string;
  product_id: string;
  name: string;
  description: string;
  category_tag: string;
  canvas_config: {
    backgroundColor: string;
    accentColor: string;
    shape: "rect" | "rounded" | "shield" | "circle";
    cornerRadiusMm?: number;
  };
  placeholders: PlaceholderFittingRules[];
}

export interface Product {
  id: string;
  division_id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  xero_account_code: string;
  min_width_mm: number;
  max_width_mm: number;
  min_height_mm: number;
  max_height_mm: number;
  default_width_mm: number;
  default_height_mm: number;
  size_presets: SizePreset[];
  materials: MaterialOption[];
  orientations: Array<"landscape" | "portrait" | "square">;
  base_setup_fee: number;
  base_unit_rate: number;
  area_rate_per_cm2: number;
  min_quantity: number;
  max_quantity: number;
  quantity_presets: number[];
  volume_tiers: VolumeTier[];
  bleed_mm: number;
  safe_margin_mm: number;
  dpi: number;
  supports_csv_merge: boolean;
  lead_time_days: number;
  is_active: boolean;
  divisions?: Division;
  templates?: ProductTemplate[];
}

export interface GalleryItem {
  id: string;
  division_id: string;
  product_id?: string | null;
  title: string;
  client_type: string;
  specs_summary: string;
  dimensions_label: string;
  material_label: string;
  quantity_label: string;
  visual_config: {
    bg?: string;
    fg?: string;
    accent?: string;
    headline?: string;
    sub?: string;
  };
  featured: boolean;
  divisions?: { id: string; slug: string; name: string; short_name: string; accent_hex: string };
  products?: { id: string; slug: string; name: string };
}

export interface DesignElement {
  id: string;
  type: "text" | "image";
  key?: string;
  label?: string;
  text?: string;
  imageDataUrl?: string;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  rotationDeg?: number;
  fontFamily?: string;
  fontSizePt?: number;
  minFontSizePt?: number;
  maxFontSizePt?: number;
  trackingEm?: number;
  minTrackingEm?: number;
  shrinkToFit?: boolean;
  align?: "left" | "center" | "right";
  color?: string;
  bold?: boolean;
  uppercase?: boolean;
  csvColumn?: string;
}

export interface DesignDocument {
  templateId?: string | null;
  backgroundColor: string;
  accentColor: string;
  shape: "rect" | "rounded" | "shield" | "circle";
  cornerRadiusMm?: number;
  widthMm: number;
  heightMm: number;
  bleedMm: number;
  safeMarginMm: number;
  elements: DesignElement[];
}

export interface PreflightCheck {
  label: string;
  passed: boolean;
  detail: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  company_name: string;
  phone: string;
  billing_address: {
    line1?: string;
    city?: string;
    postal_code?: string;
    country?: string;
  };
  role: UserRole;
  created_at: string;
}

export interface OrderProof {
  id: string;
  version_number: number;
  status: "pending_review" | "changes_requested" | "approved" | "superseded";
  design_mode: "designer" | "upload";
  design_json?: DesignDocument | null;
  uploaded_file_name?: string | null;
  uploaded_file_mime?: string | null;
  preview_svg?: string | null;
  preflight_score: number;
  preflight_checks?: PreflightCheck[];
  change_request_notes?: string | null;
  created_at: string;
}

export interface ProofApprovalLog {
  id: string;
  proof_id: string;
  version_number: number;
  action: "submitted" | "approved" | "changes_requested" | "revised";
  actor_name: string;
  actor_email: string;
  actor_role: string;
  comment: string;
  created_at: string;
}

export interface ProductionFileRecord {
  id: string;
  order_id: string;
  proof_version: number;
  folder_name: string;
  file_name: string;
  file_type: "pdf" | "png" | "csv_row_pdf" | "csv_row_png" | "csv_zip";
  storage_path: string;
  file_size_bytes: number;
  dpi: number;
  bleed_mm: number;
  csv_row_index?: number | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface OrderRecord {
  id: string;
  order_number: string;
  invoice_number: string | null;
  user_id?: string;
  product_id: string;
  division_slug: string;
  product_name: string;
  saved_design_id?: string | null;
  reordered_from_order_id?: string | null;
  status: OrderStatus;
  configuration: {
    widthMm: number;
    heightMm: number;
    materialId: string;
    materialName: string;
    materialCode?: string;
    orientation: string;
    quantity: number;
    bleedMm?: number;
    safeMarginMm?: number;
    dpi?: number;
  };
  unit_price_ex_vat: number;
  discount_pct: number;
  subtotal_ex_vat: number;
  vat_rate: number;
  vat_amount: number;
  total_inc_vat: number;
  currency: string;
  payment_status: "unpaid" | "paid" | "refunded";
  payment_provider?: string;
  paid_at?: string | null;
  current_proof_version: number;
  approved_proof_id?: string | null;
  approved_proof_version?: number | null;
  approved_at?: string | null;
  production_files_unlocked: boolean;
  has_csv_merge: boolean;
  csv_row_count: number;
  output_folder_name?: string | null;
  accounting_sync_status?: string;
  archived_at?: string | null;
  notes?: string;
  created_at: string;
  updated_at?: string;
  profiles?: {
    id?: string;
    email?: string;
    full_name?: string;
    company_name?: string;
  };
  order_proofs?: OrderProof[];
  proof_approval_logs?: ProofApprovalLog[];
  production_files?: ProductionFileRecord[];
}

export interface SavedDesignRecord {
  id: string;
  product_id: string;
  template_id?: string | null;
  name: string;
  configuration: OrderRecord["configuration"];
  design_mode: "designer" | "upload";
  design_json?: DesignDocument | null;
  uploaded_file_name?: string | null;
  preview_svg?: string | null;
  preflight_score: number;
  preflight_checks?: PreflightCheck[];
  created_at: string;
  updated_at: string;
  products?: {
    id: string;
    slug: string;
    name: string;
    divisions?: { slug: string; name: string; accent_hex: string };
  };
}

