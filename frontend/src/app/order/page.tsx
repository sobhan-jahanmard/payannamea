"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ClipboardCheck,
  FileUp,
  Save,
  Trash2,
  UploadCloud
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AuthGate, useAuth } from "../../components/auth/AuthProvider";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select } from "../../components/ui/select";
import { Textarea } from "../../components/ui/textarea";
import { createOrder, uploadOrderFile } from "../../lib/api";
import { INFORMATION_SOURCE_EXTENSIONS, isPresentationOrder, DEFAULT_PRESENTATION_STYLE, DEFAULT_PRESENTATION_FONT, PRESENTATION_STYLES, PRESENTATION_FONTS, presentationStyleLabel } from "../../lib/presentation";
import { PresentationOptions } from "../../components/presentation-options";
import { trackAnalyticsEvent } from "../../lib/analytics";
import { ANALYTICS_EVENTS } from "../../lib/analytics-events";
import { formatBytes } from "../../lib/format";
import { jalaliDateToUtcIso, jalaliMonthLength, utcIsoToJalaliDate } from "../../lib/jalali";
import {
  academicDetailLabels,
  degreeOptions,
  editingService,
  isEditingOrder,
  languageOptions,
  majorOptions,
  methodologyOptions,
  orderTypeOptions,
  orderTypeFieldConfig,
  quantityLabel,
  type QuantityType,
  universityOptions,
} from "../../lib/order-options";
import type { Order, OrderCreatePayload } from "../../types/api";

const optionalQuantity = z.preprocess((value) => {
  if (value === "" || value === null || value === undefined) {
    return undefined;
  }
  return Number(value);
}, z.number().int().min(1, "حداقل مقدار ۱ است").max(500000, "حداکثر مقدار ۵۰۰۰۰۰ است").optional());

const formSchema = z.object({
  customer_phone: z.string().trim().max(40).optional(),
  correspondence_email: z.string().trim().email("ایمیل معتبر برای سفارش وارد کنید"),
  degree: z.string(),
  university: z.string(),
  title: z.string().min(3, "عنوان یا موضوع سفارش را وارد کنید"),
  student_name: z.string().min(2, "نام و نام خانوادگی دانشجو را وارد کنید"),
  student_number: z.string().trim().max(80, "شماره دانشجویی باید کوتاه‌تر باشد"),
  order_type: z.enum(orderTypeOptions as [string, ...string[]], { message: "نوع سفارش معتبر نیست" }),
  methodology: z.string(),
  language: z.string().min(1, "زبان الزامی است"),
  field_of_study: z.string().optional(),
  faculty: z.string().optional(),
  department: z.string().optional(),
  advisor_name: z.string().optional(),
  consultant_name: z.string().optional(),
  instructor_name: z.string().optional(),
  course_name: z.string().optional(),
  title_english: z.string().optional(),
  keywords: z.string().optional(),
  abstract: z.string().optional(),
  quantity_type: z.string().min(1, "واحد حجم را انتخاب کنید"),
  quantity_value: optionalQuantity,
  requires_charts: z.boolean(),
  presentation_style: z.enum(PRESENTATION_STYLES.map(style => style.id) as [string, ...string[]]),
  presentation_font: z.enum(PRESENTATION_FONTS.map(font => font.id) as [string, ...string[]]),
  deadline: z.string().optional(),
  notes: z.string().optional(),
  moarref_code: z.string().max(120, "کد معرف باید کوتاه‌تر باشد").optional()
}).superRefine((values, ctx) => {
  const fieldConfig = orderTypeFieldConfig(values.order_type);
  if (!isEditingOrder(values)) {
    for (const field of ["degree", "university", "student_number", "methodology"] as const) {
      if (!values[field].trim()) ctx.addIssue({ code: "custom", path: [field], message: "این فیلد الزامی است." });
    }
  }
  for (const field of orderTypeFieldConfig(values.order_type).required) {
    const value = values[field];
    const isMissing = typeof value === "number" ? value < 1 : !compact(value);
    if (isMissing) {
      ctx.addIssue({
        code: "custom",
        path: [field],
        message: `${academicDetailLabels[field]} الزامی است`
      });
    }
  }

  if (!fieldConfig.quantityTypes.includes(values.quantity_type as QuantityType)) {
    ctx.addIssue({
      code: "custom",
      path: ["quantity_type"],
      message: "واحد حجم با نوع سفارش هم‌خوان نیست"
    });
  }
});

type FormValues = z.infer<typeof formSchema>;

const steps = ["نوع سفارش", "مشخصات سفارش", "فایل‌ها و منابع", "کد معرف", "بازبینی"];

const stepDescriptions = [
  "نوع خدمت را مشخص کنید تا فیلدهای بعدی دقیق‌تر شوند.",
  "اطلاعات دانشگاهی، حجم کار و الزامات خروجی را وارد کنید.",
  "فایل‌های پشتیبان و منابع اجباری یا لینک‌های مهم را ثبت کنید.",
  "اگر سفارش با معرفی شخصی ثبت شده، کد او را وارد کنید.",
  "قبل از ارسال، خلاصه سفارش را بررسی کنید."
];

function compact(value?: string) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
      {error ? <p className="text-xs font-medium text-red-700">{error}</p> : null}
    </div>
  );
}

function SearchableField({
  id,
  label,
  error,
  options,
  inputProps
}: {
  id: string;
  label: string;
  error?: string;
  options: string[];
  inputProps: InputHTMLAttributes<HTMLInputElement>;
}) {
  return (
    <Field label={label} error={error}>
      <Input list={id} {...inputProps} />
      <datalist id={id}>
        {options.map((option) => <option key={option} value={option} />)}
      </datalist>
    </Field>
  );
}

function JalaliDateField({
  label,
  error,
  value,
  onChange
}: {
  label: string;
  error?: string;
  value?: string;
  onChange: (value?: string) => void;
}) {
  const currentYear = utcIsoToJalaliDate(new Date().toISOString())?.year ?? 1405;
  const selected = utcIsoToJalaliDate(value);
  const year = selected?.year;
  const month = selected?.month;
  const day = selected?.day;
  const years = Array.from({ length: 8 }, (_, index) => currentYear + index);
  const months = Array.from({ length: 12 }, (_, index) => index + 1);
  const days = Array.from({ length: month ? jalaliMonthLength(year ?? currentYear, month) : 31 }, (_, index) => index + 1);

  function update(nextYear?: number, nextMonth?: number, nextDay?: number) {
    if (!nextYear || !nextMonth || !nextDay) {
      onChange(undefined);
      return;
    }
    const maxDay = jalaliMonthLength(nextYear, nextMonth);
    onChange(jalaliDateToUtcIso(nextYear, nextMonth, Math.min(nextDay, maxDay)));
  }

  return (
    <Field label={label} error={error}>
      <div className="grid gap-2 sm:grid-cols-3">
        <Select value={year ?? ""} onChange={(event) => update(Number(event.target.value) || undefined, month, day)}>
          <option value="">سال</option>
          {years.map((option) => <option key={option} value={option}>{option.toLocaleString("fa-IR", { useGrouping: false })}</option>)}
        </Select>
        <Select value={month ?? ""} onChange={(event) => update(year, Number(event.target.value) || undefined, day)}>
          <option value="">ماه</option>
          {months.map((option) => <option key={option} value={option}>{option.toLocaleString("fa-IR", { useGrouping: false })}</option>)}
        </Select>
        <Select value={day ?? ""} onChange={(event) => update(year, month, Number(event.target.value) || undefined)}>
          <option value="">روز</option>
          {days.map((option) => <option key={option} value={option}>{option.toLocaleString("fa-IR", { useGrouping: false })}</option>)}
        </Select>
      </div>
    </Field>
  );
}

export default function OrderPage() {
  return (
    <AuthGate>
      <OrderForm />
    </AuthGate>
  );
}

function fileKey(file: File) {
  return `${file.name}-${file.size}-${file.lastModified}`;
}

function appendFiles(current: File[], selected: File[]) {
  return [...current, ...selected];
}

function FileSummary({ files, onRemove }: { files: File[]; onRemove: (index: number) => void }) {
  if (files.length === 0) {
    return null;
  }

  return (
    <ul className="mt-3 grid gap-2 text-sm">
      {files.map((file, index) => (
        <li
          key={`${fileKey(file)}-${index}`}
          className="flex items-center justify-between gap-3 rounded-md bg-muted px-3 py-2"
        >
          <span className="truncate">{file.name}</span>
          <span className="flex shrink-0 items-center gap-2">
            <span className="ltr text-xs text-muted-foreground">{formatBytes(file.size)}</span>
            <button type="button" onClick={() => onRemove(index)} className="rounded p-1 text-red-700 hover:bg-red-50" title="حذف فایل">
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}

function OrderForm() {
  const { user } = useAuth();
  const router = useRouter();
  const isStaff = user?.role === "operator" || user?.role === "admin";
  const [step, setStep] = useState(0);
  const [maxVisitedStep, setMaxVisitedStep] = useState(0);
  const [guidelineFiles, setGuidelineFiles] = useState<File[]>([]);
  const [referenceFiles, setReferenceFiles] = useState<File[]>([]);
  const [supportingFiles, setSupportingFiles] = useState<File[]>([]);
  const [informationSource, setInformationSource] = useState<File | null>(null);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [advancingStep, setAdvancingStep] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    trigger,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      customer_phone: "",
      correspondence_email: "",
      degree: orderTypeFieldConfig(orderTypeOptions[0]).defaultDegree,
      university: universityOptions[0],
      student_name: "",
      student_number: "",
      order_type: orderTypeOptions[0],
      methodology: methodologyOptions[0],
      language: languageOptions[0],
      field_of_study: "",
      faculty: "",
      department: "",
      advisor_name: "",
      consultant_name: "",
      instructor_name: "",
      course_name: "",
      title_english: "",
      keywords: "",
      abstract: "",
      quantity_type: orderTypeFieldConfig(orderTypeOptions[0]).defaultQuantityType,
      deadline: "",
      requires_charts: false,
      presentation_style: DEFAULT_PRESENTATION_STYLE,
      presentation_font: DEFAULT_PRESENTATION_FONT,
      moarref_code: ""
    }
  });

  const watched = watch();
  const presentation = isPresentationOrder(watched);
  const editing = isEditingOrder(watched);
  const needsSource = presentation || editing;
  const sourceExtensions = editing ? [".docx"] : INFORMATION_SOURCE_EXTENSIONS;
  const validInformationSource = informationSource && sourceExtensions.some(ext => informationSource.name.toLowerCase().endsWith(ext));
  const sourceError = editing ? "فایل Word متن اصلی با پسوند DOCX را اضافه کنید." : "فایل «منبع اطلاعات» را برای ساخت پاورپوینت اضافه کنید.";
  const selectedFieldConfig = orderTypeFieldConfig(watched.order_type);
  const isDetailVisible = (field: keyof typeof academicDetailLabels) => selectedFieldConfig.visible.includes(field);
  const requiredMark = (field: keyof typeof academicDetailLabels) => selectedFieldConfig.required.includes(field) ? " *" : "";
  const quantityTypes = selectedFieldConfig.quantityTypes;
  const totalFiles = guidelineFiles.length + referenceFiles.length + supportingFiles.length + (needsSource && validInformationSource ? 1 : 0);

  useEffect(() => {
    if (!quantityTypes.includes(watched.quantity_type as QuantityType)) {
      setValue("quantity_type", selectedFieldConfig.defaultQuantityType);
    }
  }, [quantityTypes, selectedFieldConfig.defaultQuantityType, setValue, watched.quantity_type]);

  useEffect(() => {
    setValue("degree", selectedFieldConfig.defaultDegree, { shouldDirty: true });
  }, [selectedFieldConfig.defaultDegree, setValue]);

  const stepFields = useMemo<Record<number, (keyof FormValues)[]>>(
    () => ({
      0: [...(isStaff ? ["customer_phone" as const] : []), "order_type"],
      1: [
        "degree",
        "university",
        "title",
        "student_name",
        "student_number",
        "correspondence_email",
        "methodology",
        "language",
        "faculty",
        "department",
        "advisor_name",
        "consultant_name",
        "instructor_name",
        "course_name",
        "title_english",
        "keywords",
        "abstract",
        "quantity_type",
        "quantity_value",
        "presentation_style",
        "presentation_font",
      ],
      3: ["moarref_code"]
    }),
    [isStaff]
  );

  async function goNext() {
    if (step === 2 && needsSource && !validInformationSource) {
      setSubmitError(sourceError);
      document.getElementById("information-source")?.focus();
      return;
    }
    setSubmitError(null);
    setAdvancingStep(true);
    try {
      const fieldsToValidate = stepFields[step];
      const valid = fieldsToValidate ? await trigger(fieldsToValidate) : true;
      const hasRequiredCustomerPhone = !isStaff || step !== 0 || Boolean(compact(watched.customer_phone));
      if (!hasRequiredCustomerPhone) {
        setError("customer_phone", {
          type: "required",
          message: "شماره موبایل مشتری الزامی است"
        });
      }
      if (valid && hasRequiredCustomerPhone) {
        trackAnalyticsEvent(ANALYTICS_EVENTS.ORDER_STEP_COMPLETED, {
          step_number: step + 1,
          step_name: steps[step],
          order_type: watched.order_type
        });
        const next = Math.min(step + 1, steps.length - 1);
        setMaxVisitedStep((visited) => Math.max(visited, next));
        setStep(next);
      } else {
        trackAnalyticsEvent(ANALYTICS_EVENTS.ORDER_STEP_VALIDATION_FAILED, {
          step_number: step + 1,
          step_name: steps[step]
        });
      }
    } finally {
      setAdvancingStep(false);
    }
  }

  function goToStep(index: number) {
    if (index <= maxVisitedStep) {
      trackAnalyticsEvent(ANALYTICS_EVENTS.ORDER_STEP_NAVIGATED, {
        from_step: step + 1,
        to_step: index + 1
      });
      setStep(index);
    }
  }

  function goPrevious() {
    trackAnalyticsEvent(ANALYTICS_EVENTS.ORDER_STEP_BACK_CLICKED, { from_step: step + 1 });
    setStep((current) => Math.max(current - 1, 0));
  }

  async function onSubmit(values: FormValues) {
    setSubmitError(null);
    setCreatedOrder(null);
    if (needsSource && !validInformationSource) {
      setSubmitError(sourceError);
      setStep(2);
      return;
    }
    if (isStaff && !compact(values.customer_phone)) {
      setSubmitError("شماره موبایل مشتری را وارد کنید.");
      return;
    }

    const payload: OrderCreatePayload = {
      ...(isStaff ? { customer_phone: values.customer_phone!.trim() } : {}),
      correspondence_email: values.correspondence_email.trim(),
      degree: editing ? "" : values.degree,
      university: editing ? "" : values.university,
      title: values.title.trim(),
      student_name: values.student_name.trim(),
      student_number: editing ? "" : values.student_number.trim(),
      order_type: values.order_type,
      methodology: editing ? "" : values.methodology,
      language: values.language,
      field_of_study: compact(values.field_of_study),
      faculty: compact(values.faculty),
      department: compact(values.department),
      advisor_name: compact(values.advisor_name),
      consultant_name: compact(values.consultant_name),
      instructor_name: compact(values.instructor_name),
      course_name: compact(values.course_name),
      title_english: compact(values.title_english),
      keywords: compact(values.keywords),
      abstract: compact(values.abstract),
      quantity_type: values.quantity_type,
      quantity_value: values.quantity_value,
      requires_charts: !editing && values.requires_charts,
      ...(presentation ? { presentation_style: values.presentation_style, presentation_font: values.presentation_font } : {}),
      deadline: compact(values.deadline),
      notes: compact(values.notes),
      moarref_code: compact(values.moarref_code),
      references: []
    };

    try {
      trackAnalyticsEvent(ANALYTICS_EVENTS.ORDER_SUBMISSION_STARTED, {
        order_type: values.order_type,
        file_count: totalFiles,
        has_referral_code: Boolean(compact(values.moarref_code))
      });
      const order = await createOrder(payload, needsSource ? informationSource ?? undefined : undefined);
      for (const file of guidelineFiles) {
        await uploadOrderFile(order.id, "university_guideline", file);
      }
      for (const file of referenceFiles) {
        await uploadOrderFile(order.id, "reference_file", file);
      }
      for (const file of supportingFiles) {
        await uploadOrderFile(order.id, "supporting_material", file);
      }
      trackAnalyticsEvent(ANALYTICS_EVENTS.ORDER_CREATED, {
        order_type: values.order_type,
        file_count: totalFiles,
        has_referral_code: Boolean(compact(values.moarref_code))
      });
      setCreatedOrder(order);
      router.push("/orders");
    } catch (error) {
      trackAnalyticsEvent(ANALYTICS_EVENTS.ORDER_SUBMISSION_FAILED, {
        order_type: values.order_type,
        file_count: totalFiles
      });
      setSubmitError(error instanceof Error ? error.message : "ثبت سفارش ناموفق بود");
    }
  }

  const submitOrder = handleSubmit(onSubmit);

  return (
    <main className="mx-auto grid w-full max-w-7xl gap-5 px-4 py-6 lg:px-8">
      <form
        onSubmit={(event) => event.preventDefault()}
        className="grid gap-5"
        data-analytics-form={ANALYTICS_EVENTS.ORDER_FORM_STARTED}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-normal">{isStaff ? "ثبت سفارش برای مشتری" : "ثبت سفارش در دانشیار"}</h1>
            <p className="mt-1 text-sm text-muted-foreground">ابتدا نوع سفارش را انتخاب کنید، سپس مشخصات دانشگاهی، فایل‌ها و منابع لازم را وارد کنید تا سفارش برای بررسی مدیر ارسال شود.</p>
            {user && !isStaff ? (
              <p className="mt-2 text-xs text-muted-foreground">
                سفارش با حساب <span className="ltr inline-block">{user.phone}</span> ثبت می‌شود. ارتباط و هماهنگی از طریق تلگرامِ همین شماره خواهد بود.
              </p>
            ) : null}
          </div>
          {createdOrder ? (
            <Button asChild variant="outline">
              <Link href={`/status?order=${createdOrder.id}`}>
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                مشاهده وضعیت
              </Link>
            </Button>
          ) : null}
        </div>

        <div className="tool-surface p-4">
          <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-semibold">
              مرحله {Number(step + 1).toLocaleString("fa-IR")} از {steps.length.toLocaleString("fa-IR")}: {steps[step]}
            </p>
            <p className="text-xs text-muted-foreground">{stepDescriptions[step]}</p>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${((step + 1) / steps.length) * 100}%` }}
            />
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-5">
            {steps.map((label, index) => (
              <button
                key={label}
                type="button"
                onClick={() => goToStep(index)}
                disabled={index > maxVisitedStep}
                className={`flex h-12 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium transition ${
                  step === index
                    ? "border-primary bg-teal-50 text-teal-900"
                    : index < step
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                      : "border-border bg-white text-muted-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                }`}
              >
                {index < step ? (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <span className="text-xs">{Number(index + 1).toLocaleString("fa-IR")}</span>
                )}
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <section className="tool-surface p-5">
          {step === 0 ? (
            <div className="grid gap-4">
              {isStaff ? (
                <div className="rounded-md border border-primary/25 bg-teal-50 p-4">
                  <Field label="شماره موبایل مشتری *" error={errors.customer_phone?.message}>
                    <Input
                      className="ltr text-left"
                      type="tel"
                      inputMode="tel"
                      autoComplete="off"
                      maxLength={40}
                      placeholder="09123456789"
                      {...register("customer_phone", { required: "شماره موبایل مشتری الزامی است" })}
                    />
                  </Field>
                  <p className="mt-2 text-xs text-muted-foreground">در صورت نبودن این شماره، حساب مشتریِ تأییدنشده به‌صورت خودکار ساخته می‌شود.</p>
                </div>
              ) : null}
              <div>
                <h2 className="text-lg font-semibold">نوع سفارش را انتخاب کنید</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  انتخاب نوع سفارش، فیلدهای اجباری و واحد حجم کار را در مرحله بعد تنظیم می‌کند.
                </p>
              </div>
              <Field label="نوع سفارش" error={errors.order_type?.message}>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {orderTypeOptions.map((option) => (
                    <label
                      key={option}
                      className={`flex min-h-12 cursor-pointer items-center rounded-md border px-3 py-2 text-sm font-medium transition ${
                        watched.order_type === option ? "border-primary bg-teal-50 text-teal-900 shadow-sm" : "border-border bg-white hover:bg-muted"
                      }`}
                    >
                      <input type="radio" className="sr-only" value={option} {...register("order_type")} />
                      {option}
                      {option === editingService.label && (
                        <span className="ms-2 text-xs text-teal-800">هر صفحه {editingService.price_per_unit_toman.toLocaleString("fa-IR")} تومان</span>
                      )}
                    </label>
                  ))}
                </div>
              </Field>
            </div>
          ) : null}

          {step > 0 ? (
            <div className="mb-5 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <span className="font-semibold">نوع سفارش:</span> {watched.order_type}
            </div>
          ) : null}

          {step === 1 ? (
            <div className="grid gap-6">
              <div className="grid gap-4 border-b border-border pb-5 lg:grid-cols-2">
                <h2 className="text-base font-semibold lg:col-span-2">{editing ? "مشخصات متن" : "موضوع و دانشگاه"}</h2>
                <Field label={editing ? "عنوان متن *" : "عنوان یا موضوع پیشنهادی *"} error={errors.title?.message}>
                  <Input {...register("title")} />
                </Field>
                <Field label={editing ? "نام و نام خانوادگی *" : "نام و نام خانوادگی دانشجو *"} error={errors.student_name?.message}>
                  <Input autoComplete="name" {...register("student_name")} />
                </Field>
                {!editing && <Field label="شماره دانشجویی *" error={errors.student_number?.message}>
                  <Input className="ltr text-left" inputMode="numeric" {...register("student_number")} />
                </Field>}
                <Field label="ایمیل سفارش *" error={errors.correspondence_email?.message}>
                  <Input className="ltr text-left" type="email" autoComplete="email" placeholder="name@example.com" {...register("correspondence_email")} />
                </Field>
                {!editing && <>
                <SearchableField id="majors" label="رشته یا گرایش تحصیلی" error={errors.field_of_study?.message} options={majorOptions} inputProps={register("field_of_study")} />
                <Field label="مقطع تحصیلی" error={errors.degree?.message}>
                  <Select {...register("degree")}>{degreeOptions.map((option) => <option key={option}>{option}</option>)}</Select>
                </Field>
                <SearchableField id="universities" label="دانشگاه یا مؤسسه آموزشی" error={errors.university?.message} options={universityOptions} inputProps={register("university")} />
                </>}
              </div>

              {!editing && <div className="grid gap-4 border-b border-border pb-5 lg:grid-cols-2">
                <h2 className="text-base font-semibold lg:col-span-2">اطلاعات آموزشی</h2>
                {isDetailVisible("faculty") ? (
                  <Field label={`${academicDetailLabels.faculty}${requiredMark("faculty")}`} error={errors.faculty?.message}>
                    <Input {...register("faculty")} />
                  </Field>
                ) : null}
                {isDetailVisible("department") ? (
                  <Field label={`${academicDetailLabels.department}${requiredMark("department")}`} error={errors.department?.message}>
                    <Input {...register("department")} />
                  </Field>
                ) : null}
                {isDetailVisible("advisor_name") ? (
                  <Field label={`${academicDetailLabels.advisor_name}${requiredMark("advisor_name")}`} error={errors.advisor_name?.message}>
                    <Input {...register("advisor_name")} />
                  </Field>
                ) : null}
                {isDetailVisible("consultant_name") ? (
                  <Field label={`${academicDetailLabels.consultant_name}${requiredMark("consultant_name")}`} error={errors.consultant_name?.message}>
                    <Input {...register("consultant_name")} />
                  </Field>
                ) : null}
                {isDetailVisible("instructor_name") ? (
                  <Field label={`${academicDetailLabels.instructor_name}${requiredMark("instructor_name")}`} error={errors.instructor_name?.message}>
                    <Input {...register("instructor_name")} />
                  </Field>
                ) : null}
                {isDetailVisible("course_name") ? (
                  <Field label={`${academicDetailLabels.course_name}${requiredMark("course_name")}`} error={errors.course_name?.message}>
                    <Input {...register("course_name")} />
                  </Field>
                ) : null}
                {isDetailVisible("title_english") ? (
                  <Field label={`${academicDetailLabels.title_english}${requiredMark("title_english")}`} error={errors.title_english?.message}>
                    <Input className="ltr text-left" {...register("title_english")} />
                  </Field>
                ) : null}
                {isDetailVisible("keywords") ? (
                  <Field label={`${academicDetailLabels.keywords}${requiredMark("keywords")}`} error={errors.keywords?.message}>
                    <Input {...register("keywords")} placeholder="واژه‌ها را با ویرگول جدا کنید" />
                  </Field>
                ) : null}
                {isDetailVisible("abstract") ? (
                  <div className="lg:col-span-2">
                    <Field label={`${academicDetailLabels.abstract}${requiredMark("abstract")}`} error={errors.abstract?.message}>
                      <Textarea {...register("abstract")} />
                    </Field>
                  </div>
                ) : null}
              </div>}

              {presentation && <PresentationOptions style={watched.presentation_style} font={watched.presentation_font} onStyle={id => setValue("presentation_style", id, { shouldDirty: true, shouldValidate: true })} onFont={id => setValue("presentation_font", id, { shouldDirty: true, shouldValidate: true })}/>}
              <div className="grid gap-4 lg:grid-cols-2">
                <h2 className="text-base font-semibold lg:col-span-2">الزامات خروجی</h2>
                {!editing && <Field label="روش یا رویکرد انجام" error={errors.methodology?.message}>
                  <Select {...register("methodology")}>{methodologyOptions.map((option) => <option key={option}>{option}</option>)}</Select>
                </Field>}
                <Field label="زبان" error={errors.language?.message}>
                  <Select {...register("language")}>
                    {languageOptions.map((option) => <option key={option}>{option}</option>)}
                  </Select>
                </Field>
                <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
                  <Field label={editing ? "تعداد صفحات متن اصلی" : "حجم موردنیاز"} error={errors.quantity_value?.message}>
                    <Input className="ltr text-left" {...register("quantity_value")} type="number" min={1} placeholder="بعداً مشخص می‌شود" />
                  </Field>
                  <Field label="واحد" error={errors.quantity_type?.message}>
                    <Select {...register("quantity_type")}>
                      {quantityTypes.map((type) => <option key={type} value={type}>{quantityLabel(type)}</option>)}
                    </Select>
                  </Field>
                </div>
                {!editing && <label className="flex min-h-10 items-center gap-2 self-end rounded-md border border-border bg-white px-3 py-2 text-sm font-medium">
                  <input type="checkbox" className="h-4 w-4 rounded border-input accent-teal-700" {...register("requires_charts")} />
                  افزودن گراف و چارت در صورت نیاز
                </label>}
                <JalaliDateField
                  label="مهلت موردنظر برای تحویل"
                  error={errors.deadline?.message}
                  value={watched.deadline}
                  onChange={(value) => setValue("deadline", value ?? "", { shouldDirty: true, shouldValidate: true })}
                />
                <div className="lg:col-span-2">
                  <Field label={editing ? "توضیحات ویراستاری" : "توضیحات تکمیلی، خواسته‌های استاد یا نکات ضروری"} error={errors.notes?.message}>
                    <Textarea {...register("notes")} placeholder="مثلاً: دانشگاه فرمت خاصی دارد، استاد روی مدل خاصی تأکید کرده، داده‌ها آماده هستند، یا فقط اصلاح فصل‌ها لازم است." />
                  </Field>
                </div>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="grid gap-5">
              <div>
                <h2 className="text-lg font-semibold">فایل‌های سفارش</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  شیوه‌نامه و فایل‌های منبع بیشترین اثر را روی بررسی سریع و خروجی درست دارند.
                </p>
              </div>
              {needsSource && <div className="rounded-md border border-primary/40 bg-primary/5 p-4">
                <label htmlFor="information-source" className="mb-2 block font-medium">{editing ? "فایل Word برای ویراستاری *" : "منبع اطلاعات *"}</label>
                <p id="information-source-help" className="mb-3 text-sm text-muted-foreground">{editing ? "نسخهٔ قابل‌ویرایش متن اصلی را با پسوند DOCX بارگذاری کنید." : "فایل پایان‌نامه، گزارش یا متن اصلی که ارائه باید از آن ساخته شود. DOCX، PDF متنی، PPTX، TXT یا MD؛ حداکثر ۵۰ مگابایت."}</p>
                <Input id="information-source" type="file" accept={sourceExtensions.join(",")} aria-required="true" aria-describedby="information-source-help" onChange={event => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (!file) return;
                  if (!sourceExtensions.some(ext => file.name.toLowerCase().endsWith(ext)) || !file.size || file.size > 50 * 1024 * 1024) {
                    setSubmitError("منبع اطلاعات باید فایل مجاز، غیرخالی و حداکثر ۵۰ مگابایت باشد."); return;
                  }
                  setSubmitError(null); setInformationSource(file);
                }}/>
                <FileSummary files={validInformationSource && informationSource ? [informationSource] : []} onRemove={() => setInformationSource(null)}/>
              </div>}
              <div className="grid gap-5 lg:grid-cols-3">
                <div className="rounded-md border border-border bg-white p-4">
                  <div className="mb-3 flex items-center gap-2 font-medium">
                    <FileUp className="h-4 w-4 text-primary" aria-hidden="true" />
                    شیوه‌نامه، دستورالعمل یا قالب موردنیاز
                  </div>
                  <Input type="file" multiple onChange={(event) => { const selected = Array.from(event.currentTarget.files ?? []); setGuidelineFiles((current) => appendFiles(current, selected)); event.currentTarget.value = ""; }} />
                  <FileSummary files={guidelineFiles} onRemove={(index) => setGuidelineFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))} />
                </div>
                <div className="rounded-md border border-border bg-white p-4">
                  <div className="mb-3 flex items-center gap-2 font-medium">
                    <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
                    منابع، مقالات، کتاب‌ها یا داده‌ها
                  </div>
                  <Input type="file" multiple onChange={(event) => { const selected = Array.from(event.currentTarget.files ?? []); setReferenceFiles((current) => appendFiles(current, selected)); event.currentTarget.value = ""; }} />
                  <FileSummary files={referenceFiles} onRemove={(index) => setReferenceFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))} />
                </div>
                <div className="rounded-md border border-border bg-white p-4">
                  <div className="mb-3 flex items-center gap-2 font-medium">
                    <UploadCloud className="h-4 w-4 text-primary" aria-hidden="true" />
                    فایل‌های تکمیلی
                  </div>
                  <Input type="file" multiple onChange={(event) => { const selected = Array.from(event.currentTarget.files ?? []); setSupportingFiles((current) => appendFiles(current, selected)); event.currentTarget.value = ""; }} />
                  <FileSummary files={supportingFiles} onRemove={(index) => setSupportingFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))} />
                </div>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="grid gap-4">
              <div>
                <h2 className="text-lg font-semibold">کد معرف</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  اگر این سفارش از طرف شخص یا همکار خاصی معرفی شده، کد معرف را اینجا وارد کنید.
                </p>
              </div>
              <Field label="کد معرف" error={errors.moarref_code?.message}>
                <Input className="ltr text-left" {...register("moarref_code")} placeholder="مثلاً REF-123" />
              </Field>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="rounded-md border border-border bg-white p-4">
                <h2 className="mb-4 text-lg font-semibold">خلاصه سفارش</h2>
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">ایمیل سفارش</dt>
                    <dd className="ltr text-left font-medium">{watched.correspondence_email || "-"}</dd>
                  </div>
                  {!editing && <><div>
                    <dt className="text-muted-foreground">شماره دانشجویی</dt>
                    <dd className="ltr text-left font-medium">{watched.student_number || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">مقطع تحصیلی</dt>
                    <dd className="font-medium">{watched.degree}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">دانشگاه</dt>
                    <dd className="font-medium">{watched.university}</dd>
                  </div></>}
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">عنوان یا موضوع</dt>
                    <dd className="font-medium">{watched.title || "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">نوع سفارش</dt>
                    <dd className="font-medium">{watched.order_type || "-"}</dd>
                  </div>
                  {!editing && <div>
                    <dt className="text-muted-foreground">روش یا رویکرد انجام</dt>
                    <dd className="font-medium">{watched.methodology}</dd>
                  </div>}
                  <div>
                    <dt className="text-muted-foreground">حجم موردنیاز</dt>
                    <dd className="font-medium">
                      {watched.quantity_value ? `${watched.quantity_value.toLocaleString("fa-IR")} ${quantityLabel(watched.quantity_type)}` : "-"}
                    </dd>
                  </div>
                  {editing && watched.quantity_value && <div>
                    <dt className="text-muted-foreground">برآورد هزینهٔ ویراستاری</dt>
                    <dd className="font-medium">{(watched.quantity_value * editingService.price_per_unit_toman).toLocaleString("fa-IR")} تومان</dd>
                  </div>}
                  {!editing && <div>
                    <dt className="text-muted-foreground">گراف و چارت</dt>
                    <dd className="font-medium">{watched.requires_charts ? "نیاز است" : "نیاز نیست"}</dd>
                  </div>}
                  {presentation && <><div><dt className="text-muted-foreground">سبک ارائه</dt><dd className="font-medium">{presentationStyleLabel(watched.presentation_style)}</dd></div><div><dt className="text-muted-foreground">فونت ارائه</dt><dd className="font-medium">{watched.presentation_font}</dd></div></>}
                  <div>
                    <dt className="text-muted-foreground">فایل‌ها</dt>
                    <dd className="font-medium">{totalFiles.toLocaleString("fa-IR")}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">کد معرف</dt>
                    <dd className="font-medium">{watched.moarref_code || "-"}</dd>
                  </div>
                </dl>
              </div>
              <div className="rounded-md border border-border bg-white p-4">
                <h2 className="mb-4 text-lg font-semibold">وضعیت اولیه</h2>
                <div className="grid gap-3 text-sm">
                  <div className="flex items-center justify-between rounded-md bg-sky-50 px-3 py-2 text-sky-900">
                    <span>ارسال برای بررسی مدیر</span>
                    <span className="font-semibold">در انتظار تأیید</span>
                  </div>
                  <div className="flex items-center justify-between rounded-md bg-teal-50 px-3 py-2 text-teal-900">
                    <span>شروع انجام پس از تأیید</span>
                    <span className="font-semibold">بله</span>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </section>

        {submitError ? <div className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{submitError}</div> : null}
        {createdOrder ? (
          <div className="rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <span className="font-semibold">شناسه سفارش:</span> <span className="ltr inline-block">{createdOrder.id}</span>
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Button type="button" variant="outline" onClick={goPrevious} disabled={step <= 0 || isSubmitting}>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            مرحله قبل
          </Button>
          {step < steps.length - 1 ? (
            <Button type="button" onClick={goNext} loading={advancingStep} disabled={isSubmitting}>
              مرحله بعد
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : (
            <Button type="button" onClick={() => void submitOrder()} loading={isSubmitting}>
              <Save className="h-4 w-4" aria-hidden="true" />
              ثبت سفارش
            </Button>
          )}
        </div>
      </form>
    </main>
  );
}
