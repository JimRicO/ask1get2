// A local preference for the signed-in account, checked at capture time.
const key = (userId: string) => "cocktailok.v1." + userId + ".scanner";

export function cloudScanEnabled(userId: string): boolean {
  try {
    return localStorage.getItem(key(userId)) !== "device";
  } catch {
    // If we can't check the user's choice, keep the image on the device.
    return false;
  }
}

export function setCloudScanEnabled(userId: string, enabled: boolean): void {
  if (enabled) localStorage.removeItem(key(userId));
  else localStorage.setItem(key(userId), "device");
}
