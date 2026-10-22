import UserProfilePage from "../../shared/profile/UserProfilePage";
import { createRoleProfileGateway } from "../../shared/profile/profile.api";

const api = createRoleProfileGateway("admin");
export default function ProfilePage() {
  return (
    <UserProfilePage
      api={api}
      roleLabel="Администратор филиала"
      roleDescription="Лиды, группы, расписание и операционная работа филиала."
      helpText="Филиалы и права доступа назначаются руководителем клуба или системным администратором."
    />
  );
}
