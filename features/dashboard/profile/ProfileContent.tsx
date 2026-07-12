"use client";
import { useEffect, useState } from "react";
import UserForm from "@/features/dashboard/profile/UserForm";
import UserInfo from "@/features/dashboard/profile/UserInfo";
import { getUser } from "@/data-layer/user/getUser";
import { UserInfoPayload } from "@/types/userInfo";
import SkeletonForm from "@/features/dashboard/profile/SkeletonForm";
import { Button } from "@/components/ui/button";
import { redirect, useSearchParams } from "next/navigation";

export default function ProfileContent() {
  const [user, setUser] = useState<UserInfoPayload | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const searchParams = useSearchParams();
  const course = searchParams.get("course");

  const fetchUserData = async () => {
    const data = await getUser();
    setUser(data);
    if (data?.first_name && course) {
      redirect(course);
    }
  };

  const handleSave = async () => {
    await fetchUserData();
    setIsEditing(false);
  };

  useEffect(() => {
    document.title = "پنل کاربری | پروفایل";
    fetchUserData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!user) return <SkeletonForm />;

  if (!user.first_name || isEditing) {
    return (
      <>
        {isEditing && (
          <div className="flex justify-end mb-4">
            <Button variant="outline" size="sm" onClick={() => setIsEditing(false)}>
              انصراف
            </Button>
          </div>
        )}
        <UserForm refresh={handleSave} />
      </>
    );
  }

  return (
    <>
      <div className="flex justify-end mb-4">
        <Button size="sm" onClick={() => setIsEditing(true)}>
          ویرایش اطلاعات
        </Button>
      </div>
      <UserInfo data={user} />
    </>
  );
}
