import { SiteShell } from "@/components/layout/site-shell"
import { Card, CardDescription, CardTitle } from "@/components/ui/card"
import { HealthConnectTest } from "@/components/health-connect-test"

export default function SettingsPage() {
  return (
    <SiteShell>
      <div className="space-y-6">
        <Card className="space-y-2">
          <CardTitle>Settings</CardTitle>
          <CardDescription>Profile, notifications, theme, and security controls can be expanded here without changing the architecture.</CardDescription>
        </Card>
        <HealthConnectTest />
      </div>
    </SiteShell>
  )
}


