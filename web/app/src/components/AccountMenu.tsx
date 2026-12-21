import { DropdownMenu } from "radix-ui";
import { LogOut, UserRound } from "lucide-react";
import { useNavigate } from "react-router";
import { usePaths, useT } from "../i18n";
import { useAccount } from "./Account";

export function AccountMenu() {
  const { user, status, openLogin, signOut } = useAccount();
  const navigate = useNavigate();
  const paths = usePaths();
  const { t } = useT();
  if (!user)
    return (
      <button type="button" className="nav-item" aria-label={t("nav.login")} onClick={() => openLogin()} disabled={status === "restoring"}>
        <UserRound aria-hidden="true" />
        <span className="label">{status === "restoring" ? t("nav.accountLoading") : t("nav.login")}</span>
      </button>
    );
  const initial = (user.name || user.email).trim().charAt(0).toLocaleUpperCase("az");
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger className="nav-item" aria-label={t("nav.account")}>
        <span className="avatar" aria-hidden="true">{initial}</span>
        <span className="label">{user.name?.split(" ")[0] ?? t("nav.account")}</span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu menu-narrow" align="end" sideOffset={10}>
          <div className="menu-head">
            <b>{user.name ?? t("nav.yourAccount")}</b>
            <small>{user.email}</small>
          </div>
          <DropdownMenu.Item className="menu-item" onSelect={() => navigate(paths.profile)}>
            <UserRound aria-hidden="true" /> {t("nav.profile")}
          </DropdownMenu.Item>
          <DropdownMenu.Item className="menu-item" onSelect={() => void signOut()}>
            <LogOut aria-hidden="true" /> {t("nav.signOut")}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
