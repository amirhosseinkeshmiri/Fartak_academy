import { UserInfoPayload } from "@/types/userInfo";
import React from "react";
import {
  INNOVATION_FUND_QUESTION,
  INNOVATION_FUND_SIGNUP_MODEL,
} from "@/lib/signupModels";

function UserInfo({ data }: { data: UserInfoPayload }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div>
        <label>نام</label>
        <p className="mt-2 border-2 py-[5px] pr-3 rounded-md border-gray-500">
          {data.first_name}
        </p>
      </div>
      <div>
        <label>نام خانوادگی</label>
        <p className="mt-2 border-2 py-[5px] pr-3 rounded-md border-gray-500">
          {data.last_name ?? "ثبت نشده"}
        </p>
      </div>
      <div>
        <label>نام (لاتین)</label>
        <p className="mt-2 border-2 py-[5px] pr-3 rounded-md border-gray-500">
          {data.first_name_en ?? "ثبت نشده"}
        </p>
      </div>
      <div>
        <label>نام خانوادگی (لاتین)</label>
        <p className="mt-2 border-2 py-[5px] pr-3 rounded-md border-gray-500">
          {data.last_name_en ?? "ثبت نشده"}
        </p>
      </div>
      <div>
        <label>سن</label>
        <p className="mt-2 border-2 py-[5px] pr-3 rounded-md border-gray-500">
          {data.age}
        </p>
      </div>
      <div>
        <label>کد ملی</label>
        <p className="mt-2 border-2 py-[5px] pr-3 rounded-md border-gray-500">
          {data.national_code}
        </p>
      </div>
      <div>
        <label>شماره تلفن</label>
        <p className="mt-2 border-2 py-[5px] pr-3 rounded-md border-gray-500">
          {data.phone}
        </p>
      </div>
      <div>
        <label>نام شرکت</label>
        <p className="mt-2 border-2 py-[5px] pr-3 rounded-md border-gray-500">
          {data.company_name ?? "ثبت نشده"}
        </p>
      </div>
      <div>
        <label>نام شرکت (لاتین)</label>
        <p className="mt-2 border-2 py-[5px] pr-3 rounded-md border-gray-500">
          {data.company_name_en ?? "ثبت نشده"}
        </p>
      </div>
      <div>
        <label>نوع ثبت نام</label>
        <p className="mt-2 border-2 py-[5px] pr-3 rounded-md border-gray-500">
          {data.signup_model}
        </p>
      </div>
      <div>
        <label>جنسیت</label>
        <p className="mt-2 border-2 py-[5px] pr-3 rounded-md border-gray-500">
          {data.gender === "man"
            ? "آقا"
            : data.gender === "woman"
              ? "خانم"
              : "ثبت نشده"}
        </p>
      </div>
      {data.signup_model === INNOVATION_FUND_SIGNUP_MODEL && (
        <div className="md:col-span-2">
          <label>{INNOVATION_FUND_QUESTION}</label>
          <p className="mt-2 whitespace-pre-wrap rounded-md border-2 border-gray-500 px-3 py-[5px]">
            {data.innovation_fund_answer ?? "ثبت نشده"}
          </p>
        </div>
      )}
    </div>
  );
}

export default UserInfo;
