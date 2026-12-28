import { Link } from "react-router-dom";
import { Stage } from "@/components/Stage";
import { useApp } from "@/state/app";

export default function NotFound() {
  const { t } = useApp();
  return <Stage scene="field" input={{ hour: 19.2 }} title={t("This page does not exist")} lead={t("The link may be old or mistyped.")}><Link className="btn btn-sun mt-7" to="/">{t("Go to today's advice")}</Link></Stage>;
}
