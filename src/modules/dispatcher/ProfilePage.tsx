import UserProfilePage from "../../shared/profile/UserProfilePage";
import { createRoleProfileGateway } from "../../shared/profile/profile.api";

const api = createRoleProfileGateway("dispatcher");
export default function ProfilePage() {
  return (
    <UserProfilePage
      api={api}
      roleLabel="Диспетчер"
      roleDescription="Клубы, филиалы, сотрудники и распределение заявок."
      helpText="Доступ к филиалам и системные права назначаются владельцем клуба или системным администратором."
    />
  );
}
