"use client";

import { useRouter } from "next/navigation";
import Image from "next/image";
import { PRODUCT } from "@/config/brand";
import { useUIStore } from "@/store/ui.store";
import { useAuthStore } from "@/store/auth.store";
import { useOperatorBroadcaster } from "@/hooks/usePresentationSync";
import { EmergencyControls } from "./EmergencyControls";
import { TransitionPicker } from "./TransitionPicker";
import { OutputsMenu } from "./OutputsMenu";

export function TopBar() {
  useOperatorBroadcaster();
  const router = useRouter();
  const serviceOpen = useUIStore((state) => state.isServicePanelOpen);
  const resourcesOpen = useUIStore((state) => state.isControlPanelOpen);
  const toggleService = useUIStore((state) => state.toggleServicePanel);
  const toggleResources = useUIStore((state) => state.toggleControlPanel);
  const user = useAuthStore((state) => state.user);
  const organization = useAuthStore((state) => state.organization);
  const signOut = useAuthStore((state) => state.signOut);

  return (
    <header className="operator-topbar operator-header">
      <div className="operator-wordmark">
        <Image className="brand-mark" src={PRODUCT.icon} alt="" width={32} height={32} unoptimized />
        <span className="brand-name">{PRODUCT.name}</span>
      </div>
      <EmergencyControls />
      <div className="operator-header-tools">
        <OutputsMenu />
        <details className="operator-settings">
          <summary className="operator-button">Setup</summary>
          <div className="operator-settings-panel">
            <div className="panel-toggles">
              <button className="operator-chip" aria-pressed={serviceOpen} onClick={toggleService}>Service panel</button>
              <button className="operator-chip" aria-pressed={resourcesOpen} onClick={toggleResources}>Resources panel</button>
            </div>
            <TransitionPicker />
            {user && <div className="operator-account">
              <span>{user.displayName}{organization ? ` · ${organization.name}` : ""}</span>
              <button className="operator-button" onClick={async () => {
                await signOut();
                router.push("/auth/login");
              }}>Sign out</button>
            </div>}
          </div>
        </details>
      </div>
    </header>
  );
}
