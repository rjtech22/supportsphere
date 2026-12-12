import { Suspense } from "react";
import { RouteAnalytics } from "@/components/RouteAnalytics";

export function Analytics() {
  return <Suspense fallback={null}><RouteAnalytics /></Suspense>;
}
