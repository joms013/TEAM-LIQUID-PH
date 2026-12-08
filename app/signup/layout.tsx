import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create account | Hope ERP",
  description: "Request access to the Hope, Inc. team workspace.",
};

export default function SignupLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
