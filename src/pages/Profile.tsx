import { useEffect, useState } from "react";
import { useNavigate } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { InstallApp } from "@/components/OfflineCellarSetup";
import { Switch } from "@/components/ui/switch";
import {
  cloudScanEnabled,
  setCloudScanEnabled,
} from "@/cocktail/scan-preference";
import { User, LogOut, Play } from "lucide-react";
import { toast } from "sonner";
import { Session } from "@supabase/supabase-js";
import wineVirtueLogoAsset from "@/assets/wine-virtue-seal.png.asset.json";
const wineVirtueLogo = wineVirtueLogoAsset.url;
import { Link } from "@tanstack/react-router";
import SommelierVoicePicker from "@/components/SommelierVoicePicker";
import SommelierBehaviorPicker from "@/components/SommelierBehaviorPicker";

function CocktailScanner({ userId }: { userId: string }) {
  const [enabled, setEnabled] = useState(() => cloudScanEnabled(userId));
  function change(next: boolean) {
    try {
      setCloudScanEnabled(userId, next);
      setEnabled(next);
    } catch {
      toast.error("Couldn’t save the scanner preference on this device.");
    }
  }

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-5">
      <div>
        <label
          htmlFor="cocktail-scan-ai"
          className="font-serif text-xl text-primary"
        >
          AI for cocktail scans
        </label>
        <p
          id="cocktail-scan-help"
          className="mt-1 text-sm text-muted-foreground"
        >
          {enabled
            ? "Send photos for multilingual recognition of bottles, recipes and menus."
            : "Read printed text on this device only. Bottle identification is off."}
        </p>
      </div>
      <Switch
        id="cocktail-scan-ai"
        aria-describedby="cocktail-scan-help"
        checked={enabled}
        onCheckedChange={change}
      />
    </div>
  );
}

const Profile = () => {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const manifesto = `Wine & Virtue
Keep track of your bottles. Collection is recollection. Intimacy is legacy.

To taste is to feel.
To collect is to remember.

This is not an app.
It's your private archive.
Only fill your cellar with the bottles
that make you feel alive.

"Il faut être toujours ivre.
That's all there is to it — it's the only way.
But on what? Wine, poetry, or virtue, as you wish."
— Charles Baudelaire`;

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (!session) {
        navigate("/auth");
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        if (!session) {
          navigate("/auth");
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      toast.success("Signed out successfully");
      navigate("/auth");
    } catch (error: any) {
      toast.error("Failed to sign out");
    }
  };

  /* The manifesto string above is the shipped copy, unchanged. It is split
     here only to typeset it: the couplet wants its own ruled band and the
     Baudelaire wants a pull quote, and neither is reachable from one
     whitespace-preserved paragraph. */
  const blocks = manifesto.split("\n\n");
  const [openingTitle, ...openingRest] = (blocks[0] ?? "").split("\n");
  const couplet = (blocks[1] ?? "").split("\n");
  const archiveLines = (blocks[2] ?? "").split("\n");
  const quoteLines = (blocks[3] ?? "").split("\n");
  const attribution = quoteLines[quoteLines.length - 1] ?? "";
  const quoteBody = quoteLines.slice(0, -1);

  return (
    <Layout>
      <div className="min-h-screen">
        <div className="mx-auto max-w-[1180px] px-4 pt-8 pb-6">
          <h1 className="page-title">Profile</h1>
          <p className="page-subtitle">Your cellar, <em>manifesto</em> &amp; account.</p>
        </div>
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-start gap-x-12 gap-y-10 px-4 pt-4 pb-10">
          {/* The manifesto is the screen, not a card on it. */}
          <div className="max-w-[660px] flex-[1_1_420px]">
            <h1 className="font-serif font-bold leading-[1.05] tracking-[-0.02em] text-foreground text-[clamp(30px,4.2vw,46px)]">
              {openingTitle}
            </h1>
            {openingRest.map((line, i) => (
              <p key={i} className="mt-4 max-w-[54ch] text-[18px] leading-[1.6] text-wine-champagne">
                {line}
              </p>
            ))}

            <div className="my-9 border-y border-border py-7">
              {couplet.map((line, i) => (
                <p
                  key={i}
                  className="font-serif italic leading-[1.3] text-foreground text-[clamp(20px,2.6vw,34px)]"
                >
                  {line}
                </p>
              ))}
            </div>

            {archiveLines.map((line, i) => (
              <p key={i} className="max-w-[54ch] text-[18px] leading-[1.6] text-wine-champagne">
                {line}
              </p>
            ))}

            <blockquote className="mt-9 border-l border-primary pl-6">
              {quoteBody.map((line, i) => (
                <p
                  key={i}
                  className="font-serif italic leading-[1.35] text-foreground text-[clamp(20px,2.6vw,34px)]"
                >
                  {line}
                </p>
              ))}
              <footer className="mt-3 font-mono text-[10px] uppercase tracking-[0.11em] text-muted-foreground">
                {attribution}
              </footer>
            </blockquote>
          </div>

          {/* Right column: the seal, then the account. This screen reads no
              other fields, so nothing else appears here. */}
          <div className="flex-[1_1_260px] lg:sticky lg:top-[92px]">
            <div className="flex justify-center">
              <img src={wineVirtueLogo} alt="Wine & Virtue" className="h-auto w-48 opacity-90" />
            </div>
            <Link
              to="/intro"
              search={{ replay: true }}
              className="mt-6 flex items-center gap-4 rounded-md border border-border bg-card p-5 transition-colors hover:border-primary"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-primary">
                <Play className="h-5 w-5 text-primary" strokeWidth={1.6} />
              </div>
              <div>
                <div className="font-serif text-[19px] leading-tight text-foreground">Experience the film</div>
                <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.11em] text-muted-foreground">
                  Watch the intro
                </div>
              </div>
            </Link>

            <div className="mt-8 border border-border bg-card p-6 rounded-md">
              <div className="flex items-center gap-4">
                <div className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full border border-border">
                  <User className="h-7 w-7 text-wine-champagne" strokeWidth={1.6} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-serif text-[21px] leading-tight text-foreground">
                    {session?.user?.user_metadata?.full_name || session?.user?.email}
                  </div>
                  <div className="mt-1 truncate font-mono text-[10px] tracking-[0.05em] text-muted-foreground">
                    {session?.user?.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  title="Sign out"
                  className="shrink-0 rounded-md p-2 text-muted-foreground transition-colors hover:text-[#E8986A]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
            {session && <InstallApp />}
            <SommelierVoicePicker />
            <SommelierBehaviorPicker />
            {session && (
              <CocktailScanner key={session.user.id} userId={session.user.id} />
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Profile;
