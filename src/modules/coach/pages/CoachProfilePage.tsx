import UserProfilePage from "../../../shared/profile/UserProfilePage";
import { CoachApi } from "../coach.api";

export default function CoachProfilePage() {
  return (
    <UserProfilePage
      api={CoachApi}
      coach
      roleLabel="Тренер"
      roleDescription="Тренировки, группы и отчёты по занятиям."
      helpText="Обратитесь к администратору клуба, если нужно изменить филиалы, группы или роль."
    />
  );
}
