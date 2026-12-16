import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { valibotResolver } from "@hookform/resolvers/valibot";
import { UserInfoForm, userInfoSchema } from "../schema";

import { getUser } from "@/data-layer/user/getUser";
import { addUser } from "@/data-layer/user/addUser";
import { UserInfoPayload } from "@/types/userInfo";
import { toast } from "react-toastify";
import { innovationFundAnswerForSave } from "@/lib/signupModels";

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
          innovation_fund_answer: res.innovation_fund_answer ?? "",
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

    const answerResult = innovationFundAnswerForSave(
      values.signup_model,
      values.innovation_fund_answer,
    );
    if (!answerResult.success) {
      form.setError("innovation_fund_answer", {
        type: "required",
        message: answerResult.message,
      });
      form.setFocus("innovation_fund_answer");
      return;
    }
    form.clearErrors("innovation_fund_answer");

    const payload = {
      ...values,
      national_code: String(values.national_code),
      innovation_fund_answer: answerResult.value ?? "",
    };

    setLoading(true);
    try {
      await addUser(payload);
      toast.success("اطلاعات ثبت شد. هم اکنون میتوانید خرید کنید");
      refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "ذخیره اطلاعات انجام نشد. دوباره تلاش کنید.",
      );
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
