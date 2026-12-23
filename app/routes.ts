import PaymentPage from "./components/PaymentPage";
import type { ComponentType } from "react";

export interface AppRoute {
  path: string;
  Component?: ComponentType;
  children?: AppRoute[];
}

const routes: AppRoute[] = [
  {
    path: "/",
    children: [
      {
        path: ":serviceReferenceNumber/checkout",
        Component: PaymentPage,
      },
      {
        path: "pay/:reference",
        Component: PaymentPage,
      },
      {
        path: "checkout",
        Component: PaymentPage,
      },
      {
        path: "*",
        Component: PaymentPage,
      },
    ],
  },
];

export default routes;
