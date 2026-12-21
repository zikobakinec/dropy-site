import { DropdownMenu } from "radix-ui";
import { LogOut, UserRound } from "lucide-react";
import { useNavigate } from "react-router";
import { paths } from "../lib/links";
import { useAccount } from "./Account";

export function AccountMenu() {
  const { user, status, openLogin, signOut } = useAccount();
  const navigate = useNavigate();
  if (!user)
    return (
      <button type="button" className="nav-item" aria-label="Daxil ol" onClick={() => openLogin()} disabled={status === "restoring"}>
        <UserRound aria-hidden="true" />
        <span className="label">{status === "restoring" ? "Hesab…" : "Daxil ol"}</span>
      </button>
    );
  const initial = (user.name || user.email).trim().charAt(0).toLocaleUpperCase("az");
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger className="nav-item" aria-label="Hesab">
        <span className="avatar" aria-hidden="true">{initial}</span>
        <span className="label">{user.name?.split(" ")[0] ?? "Hesab"}</span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="menu menu-narrow" align="end" sideOffset={10}>
          <div className="menu-head">
            <b>{user.name ?? "Hesabınız"}</b>
            <small>{user.email}</small>
          </div>
          <DropdownMenu.Item className="menu-item" onSelect={() => navigate(paths.profile)}>
            <UserRound aria-hidden="true" /> Profil
          </DropdownMenu.Item>
          <DropdownMenu.Item className="menu-item" onSelect={() => void signOut()}>
            <LogOut aria-hidden="true" /> Çıxış
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
