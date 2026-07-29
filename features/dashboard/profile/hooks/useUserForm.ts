import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { UserInfoForm, userInfoSchema } from "../schema";

import { getUser } from "@/data-layer/user/getUser";
import { addUser } from "@/data-layer/user/addUser";
import { UserInfoPayload } from "@/types/userInfo";
import { toast } from "react-toastify";

export function useUserForm(refresh: () => void) {
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<UserInfoPayload | null>(null);

  useEffect(() => {
    async function fetchUser() {
      const res = await getUser();
      setUser(res);
      if (res) {
        form.reset({
          first_name: res.first_name ?? "",
          last_name: res.last_name ?? "",
          first_name_en: res.first_name_en ?? "",
          last_name_en: res.last_name_en ?? "",
          age: res.age ?? undefined,
          national_code: res.national_code
            ? Number(res.national_code)
            : undefined,
          company_name: res.company_name ?? "",
          company_name_en: res.company_name_en ?? "",
          signup_model:
            (res.signup_model as UserInfoForm["signup_model"]) ?? undefined,
          gender: (res.gender as UserInfoForm["gender"]) ?? undefined,
        });
      }
    }
    fetchUser();
  }, []);

  const form = useForm<UserInfoForm>({
    resolver: valibotResolver(userInfoSchema),
  });

  const onSubmit = async (values: UserInfoForm) => {
    if (!user || loading) return;

    const payload = {
      ...values,
      national_code: String(values.national_code),
    };

    setLoading(true);
    try {
      await addUser(payload);
      toast.success("اطلاعات ثبت شد. هم اکنون میتوانید خرید کنید");
      refresh();
    } catch {
      toast.error("ذخیره اطلاعات انجام نشد. دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  };

  return {
    user,
    loading,
    form,
    onSubmit,
  };
}
