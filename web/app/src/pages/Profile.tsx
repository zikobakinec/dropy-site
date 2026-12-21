import { Dialog } from "radix-ui";
import { Bookmark, LifeBuoy, LogOut, Store, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAccount } from "../components/Account";
import { AppOnlyNote } from "../components/AppPromo";
import { Crumbs } from "../components/Crumbs";
import { EmptyState } from "../components/States";
import { SUPPORT_URL } from "../lib/links";
import { usePaths, useT } from "../i18n";
import { usePageTitle } from "../lib/use-page-title";

function DeleteAccount() {
  const { deleteAccount, favorites, follows } = useAccount();
  const navigate = useNavigate();
  const paths = usePaths();
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog.Root>
      <Dialog.Trigger className="danger">
        <Trash2 aria-hidden="true" /> {t("profile.delete")}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="modal" aria-describedby="del-desc">
          <Dialog.Title className="modal-title">{t("profile.deleteTitle")}</Dialog.Title>
          <div id="del-desc" className="modal-lead">
            <p>{t("profile.deleteText")}</p>
            <ul>
              <li>{t("profile.deleteSaved", { n: favorites.length })}</li>
              <li>{t("profile.deleteFollows", { n: follows.length })}</li>
              <li>{t("profile.deleteBadges")}</li>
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
                setError(t("profile.deleteError"));
                setBusy(false);
              }
            }}
          >
            {busy ? t("profile.deleting") : t("profile.deleteConfirm")}
          </button>
          <Dialog.Close className="btn btn-ghost btn-block">{t("profile.cancel")}</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ProfilePage() {
  const { t } = useT();
  usePageTitle(t("nav.profile"));
  const { user, status, openLogin, signOut } = useAccount();
  const navigate = useNavigate();
  const paths = usePaths();
  return (
    <div className="shell">
      <header className="page-head">
        <Crumbs items={[{ to: paths.home, label: t("nav.home") }, { label: t("nav.profile") }]} />
        <div className="page-title">
          <h1>{t("nav.profile")}</h1>
        </div>
      </header>
      {!user ? (
        status === "restoring" ? (
          <div className="skel" style={{ height: 120, maxWidth: 640, borderRadius: 22 }} />
        ) : (
          <EmptyState
            art="stores"
            title={t("profile.loginTitle")}
            text={t("profile.loginText")}
            action={
              <button type="button" className="btn btn-dark btn-lg" onClick={() => openLogin()}>
                {t("auth.signIn")}
              </button>
            }
          />
        )
      ) : (
        <div className="profile">
          <div className="profile-card">
            <span className="avatar" aria-hidden="true">{(user.name || user.email).charAt(0).toLocaleUpperCase("az")}</span>
            <div>
              <b>{user.name ?? t("profile.noName")}</b>
              <small>{user.email}</small>
            </div>
          </div>
          <nav className="profile-links" aria-label={t("nav.account")}>
            <Link to={paths.saved}><Bookmark aria-hidden="true" /> {t("profile.savedDeals")}</Link>
            <Link to={`${paths.saved}?bolme=magazalar`}><Store aria-hidden="true" /> {t("saved.stores")}</Link>
            <a href={SUPPORT_URL}><LifeBuoy aria-hidden="true" /> {t("footer.support")}</a>
            <button type="button" onClick={async () => { await signOut(); navigate(paths.home); }}>
              <LogOut aria-hidden="true" /> {t("nav.signOut")}
            </button>
            <DeleteAccount />
          </nav>
          <AppOnlyNote feature={t("profile.appOnly")} />
        </div>
      )}
    </div>
  );
}
