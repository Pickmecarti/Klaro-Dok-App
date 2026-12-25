import { HeaderActionsProvider } from "@agent-native/toolkit/app-shell";

import { Shell } from "@/components/klaro/Shell";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <HeaderActionsProvider>
      <Shell>{children}</Shell>
    </HeaderActionsProvider>
  );
}
