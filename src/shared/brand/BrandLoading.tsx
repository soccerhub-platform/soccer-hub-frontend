import BrandMark from "../ui/BrandMark";

export default function BrandLoading() {
  return <div className="brand-loading" role="status" aria-live="polite">
    <BrandMark />
    <div className="startup-progress" aria-hidden="true" />
    <span>Загружаем рабочее пространство…</span>
  </div>;
}
