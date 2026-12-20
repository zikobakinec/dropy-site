import { Dialog } from "radix-ui";
import { Bookmark, LifeBuoy, LogOut, Store, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAccount } from "../components/Account";
import { AppOnlyNote } from "../components/AppPromo";
import { Crumbs } from "../components/Crumbs";
import { EmptyState } from "../components/States";
import { SUPPORT_URL, paths } from "../lib/links";
import { usePageTitle } from "../lib/use-page-title";

function DeleteAccount() {
  const { deleteAccount, favorites, follows } = useAccount();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog.Root>
      <Dialog.Trigger className="danger">
        <Trash2 aria-hidden="true" /> Hesabı sil
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="modal" aria-describedby="del-desc">
          <Dialog.Title className="modal-title">Hesabı silmək istədiyinizdən əminsiniz?</Dialog.Title>
          <div id="del-desc" className="modal-lead">
            <p>Hesabınızı sildikdə yadda saxlanılan bütün endirimlər, izlədiyiniz brendlər və fərdi bildiriş tənzimləmələriniz həmişəlik silinəcəkdir.</p>
            <ul>
              <li>{favorites.length} yadda saxlanılmış endirim</li>
              <li>{follows.length} izlənilən mağaza</li>
              <li>Profil və nailiyyət medalları</li>
            </ul>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button
            type="button"
            className="btn btn-primary btn-block btn-lg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await deleteAccount();
                navigate(paths.home);
              } catch {
                setError("Hesab silinə bilmədi. Bir az sonra yenidən cəhd edin.");
                setBusy(false);
              }
            }}
          >
            {busy ? "Silinir…" : "Bəli, hesabımı həmişəlik sil"}
          </button>
          <Dialog.Close className="btn btn-ghost btn-block">Ləğv et</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ProfilePage() {
  usePageTitle("Profil");
  const { user, status, openLogin, signOut } = useAccount();
  const navigate = useNavigate();
  return (
    <div className="shell">
      <header className="page-head">
        <Crumbs items={[{ to: paths.home, label: "Ana səhifə" }, { label: "Profil" }]} />
        <div className="page-title">
          <h1>Profil</h1>
        </div>
      </header>
      {!user ? (
        status === "restoring" ? (
          <div className="skel" style={{ height: 120, maxWidth: 640, borderRadius: 22 }} />
        ) : (
          <EmptyState
            art="stores"
            title="Hesabınıza daxil olun"
            text="Tətbiqdəki hesabınızla daxil olun: yadda saxladıqlarınız və izlədiyiniz mağazalar burada da görünəcək."
            action={
              <button type="button" className="btn btn-dark btn-lg" onClick={() => openLogin()}>
                Daxil olun
              </button>
            }
          />
        )
      ) : (
        <div className="profile">
          <div className="profile-card">
            <span className="avatar" aria-hidden="true">{(user.name || user.email).charAt(0).toLocaleUpperCase("az")}</span>
            <div>
              <b>{user.name ?? "Adınız tətbiqdə dəyişdirilə bilər"}</b>
              <small>{user.email}</small>
            </div>
          </div>
          <nav className="profile-links" aria-label="Hesab">
            <Link to={paths.saved}><Bookmark aria-hidden="true" /> Yadda saxlanılan endirimlər</Link>
            <Link to={`${paths.saved}?bolme=magazalar`}><Store aria-hidden="true" /> İzlənilən mağazalar</Link>
            <a href={SUPPORT_URL}><LifeBuoy aria-hidden="true" /> Dəstək</a>
            <button type="button" onClick={async () => { await signOut(); navigate(paths.home); }}>
              <LogOut aria-hidden="true" /> Çıxış
            </button>
            <DeleteAccount />
          </nav>
          <AppOnlyNote feature="Qiymət və söz alarmları, ailə siyahısı, Klub və dəvətlər" />
        </div>
      )}
    </div>
  );
}
