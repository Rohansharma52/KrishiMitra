import { Link } from "react-router-dom";
import { PageTitle } from "@/components/ui";
import { useApp } from "@/state/app";

export default function NotFound() {
  const { t } = useApp();
  return <><PageTitle title={t("This page does not exist")}>{t("The link may be old or mistyped.")}</PageTitle><Link className="btn btn-primary" to="/">{t("Go to today's advice")}</Link></>;
}
