"use client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UseFormReturn } from "react-hook-form";
import { UserInfoForm } from "./schema";
import { UserInfoPayload } from "@/types/userInfo";
import {
  INNOVATION_FUND_ANSWER_MAX_LENGTH,
  INNOVATION_FUND_QUESTION,
  INNOVATION_FUND_SIGNUP_MODEL,
  SIGNUP_MODEL_OPTIONS,
} from "@/lib/signupModels";

export default function UserFormFields({
  form,
  user,
  loading,
}: {
  form: UseFormReturn<UserInfoForm>;
  user: UserInfoPayload | null;
  loading: boolean;
}) {
  const {
    register,
    formState: { errors },
  } = form;
  const signupModel = form.watch("signup_model");
  const showInnovationFundQuestion =
    signupModel === INNOVATION_FUND_SIGNUP_MODEL;

  return (
    <div className="flex flex-col md:grid md:grid-cols-2 gap-5">
      <div>
        <label>نام</label>
        <Input
          className="mt-2 border-2 border-gray-500"
          {...register("first_name")}
        />
        {errors.first_name && (
          <p className="text-red-500 mt-4 text-sm">
            {errors.first_name.message}
          </p>
        )}
      </div>

      <div>
        <label>نام خانوادگی</label>
        <Input
          className="mt-2 border-2 border-gray-500"
          {...register("last_name")}
        />
        {errors.last_name && (
          <p className="text-red-500 mt-4 text-sm">
            {errors.last_name.message}
          </p>
        )}
      </div>

      <div>
        <label>نام (لاتین)</label>
        <Input
          className="mt-2 border-2 border-gray-500"
          {...register("first_name_en")}
        />
        {errors.first_name_en && (
          <p className="text-red-500 mt-4 text-sm">
            {errors.first_name_en.message}
          </p>
        )}
      </div>

      <div>
        <label>نام خانوادگی (لاتین)</label>
        <Input
          className="mt-2 border-2 border-gray-500"
          {...register("last_name_en")}
        />
        {errors.last_name_en && (
          <p className="text-red-500 mt-4 text-sm">
            {errors.last_name_en.message}
          </p>
        )}
      </div>

      <div>
        <label>سن</label>
        <Input
          className="mt-2 border-2 border-gray-500"
          type="number"
          {...register("age", { valueAsNumber: true })}
        />
        {errors.age && (
          <p className="text-red-500 mt-4 text-sm">{errors.age.message}</p>
        )}
      </div>

      <div>
        <label>کد ملی</label>
        <Input
          className="mt-2 border-2 border-gray-500"
          {...register("national_code", { valueAsNumber: true })}
        />
        {errors.national_code && (
          <p className="text-red-500 mt-4 text-sm">
            {errors.national_code.message}
          </p>
        )}
      </div>

      <div>
        <label>شماره تلفن</label>
        <p className="mt-2 border-2 h-9 py-[6px] pr-3 rounded-md border-gray-500">
          {user?.phone}
        </p>
      </div>

      <div>
        <label>نام شرکت</label>
        <Input
          className="mt-2 border-2 border-gray-500"
          {...register("company_name")}
        />
      </div>
      <div>
        <label>نام شرکت (لاتین)</label>
        <Input
          className="mt-2 border-2 border-gray-500"
          {...register("company_name_en")}
        />
      </div>

      <div>
        <label htmlFor="signup_model">نوع ثبت نام</label>
        <select
          id="signup_model"
          {...register("signup_model")}
          className="block w-full dark:bg-black mt-2 dark:text-white appearance-none rounded-lg border border-gray-300 bg-white py-2 px-4 pr-8 text-gray-700 focus:border-blue-500 focus:outline-none  focus:ring-1 focus:ring-blue-500"
        >
          <option value="">انتخاب کنید</option>
          {SIGNUP_MODEL_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {errors.signup_model && (
          <p className="text-red-500 mt-4 text-sm">
            {errors.signup_model.message}
          </p>
        )}
      </div>

      {showInnovationFundQuestion && (
        <div className="md:col-span-2">
          <label htmlFor="innovation_fund_answer" className="font-medium">
            {INNOVATION_FUND_QUESTION} <span aria-hidden="true">*</span>
            <span className="sr-only"> (الزامی)</span>
          </label>
          <textarea
            id="innovation_fund_answer"
            rows={5}
            maxLength={INNOVATION_FUND_ANSWER_MAX_LENGTH}
            disabled={loading}
            aria-required="true"
            aria-invalid={Boolean(errors.innovation_fund_answer)}
            aria-describedby={
              errors.innovation_fund_answer
                ? "innovation-fund-answer-help innovation-fund-answer-error"
                : "innovation-fund-answer-help"
            }
            className="mt-2 block w-full resize-y rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-black dark:text-white"
            {...register("innovation_fund_answer")}
          />
          <p
            id="innovation-fund-answer-help"
            className="mt-2 text-sm text-muted-foreground"
          >
            پاسخ به این سؤال برای این مدل ثبت‌نام الزامی است.
          </p>
          {errors.innovation_fund_answer && (
            <p
              id="innovation-fund-answer-error"
              role="alert"
              className="mt-2 text-sm text-red-500"
            >
              {errors.innovation_fund_answer.message}
            </p>
          )}
        </div>
      )}

      <div>
        <label htmlFor="gender">جنسیت</label>
        <select
          id="gender"
          {...register("gender")}
          className="block w-full dark:bg-black mt-2 dark:text-white appearance-none rounded-lg border border-gray-300 bg-white py-2 px-4 pr-8 text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          <option value="">انتخاب کنید</option>
          <option value="man">آقا</option>
          <option value="woman">خانم</option>
        </select>
        {errors.gender && (
          <p className="text-red-500 mt-4 text-sm">{errors.gender.message}</p>
        )}
      </div>

      <Button disabled={loading} type="submit" className="w-full col-span-2">
        {loading ? "در حال ذخیره..." : "ذخیره اطلاعات"}
      </Button>
    </div>
  );
}
