import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/error/billing";

export const messages = {
  "error.billing.lifecycleFailed": "تعذّر تغيير خطة الخادم. حدّث صفحة الفوترة وأعد المحاولة.",
  "error.billing.confirmMismatch": "اكتب اسم الخادم لحذفه.",
  "error.billing.restartBusy": "لا يمكن إعادة تشغيل الخادم الآن. أعد المحاولة بعد دقيقة.",
  "error.billing.restartUnavailable": "لا يمكن إعادة تشغيل هذا الخادم من هنا. تواصل مع الدعم.",
  "error.billing.planRequired": "انتهت خطة هذا الخادم. جدّدها لتشغيل الخادم.",
  "error.billing.planSoldOut": "نفدت هذه الخطة. اختر خطة أخرى.",
  "error.billing.storageUnavailable": "هذه السعة التخزينية غير متاحة لهذا الخادم.",
  "error.billing.storagePaymentFailed": "أخفق الدفع مقابل السعة التخزينية. حدّث طريقة الدفع وأعد المحاولة.",
  "error.billing.planChangeUnavailable": "تغيير الخطة هذا غير متاح لهذا الخادم.",
  "error.billing.planPaymentFailed": "أخفق الدفع مقابل الخطة الجديدة. حدّث طريقة الدفع وأعد المحاولة.",
  "error.billing.planQuoteExpired": "تغيّر السعر. راجع السعر الجديد وأعد المحاولة.",
  "error.billing.licenseExists": "لهذا الحساب ترخيص بالفعل. غيّر مستخدميه بدلًا من ذلك.",
  "error.billing.licenseCurrency": "يجب أن يستخدم الترخيص عملة خططك الأخرى.",
  "error.billing.planCurrency": "يجب أن تستخدم الخطة الجديدة عملة خططك الأخرى.",
  "error.billing.licenseUsersInUse": "لا يمكن أن يكون عدد مستخدمي الترخيص أقل من عدد من يستخدمونه الآن.",
  "error.billing.licensePaymentFailed": "أخفق الدفع مقابل المستخدمين المضافين. حدّث طريقة الدفع وأعد المحاولة.",
  "error.billing.licensePaymentConfirmation":
    "يجب أن يؤكد مصرفك الدفع مقابل المستخدمين المضافين. حدّث OpenBot، ثم أعد المحاولة.",
  "error.billing.licenseUnavailable": "التراخيص غير متاحة الآن.",
  "error.billing.googleAppsHostRequired": "يمكن لخادم OpenBot فقط شراء استدعاءات تطبيقات Google.",
  "error.billing.googleAppsRequestInvalid": "طلب استدعاءات تطبيقات Google غير صالح.",
  "error.billing.googleAppsMonthInvalid": "يمكنك شراء استدعاءات تطبيقات Google لهذا الشهر أو الشهر الماضي فقط.",
  "error.billing.googleAppsBlockReleased": "توقف شراء استدعاءات تطبيقات Google هذا. أرسله مرة أخرى بمعرّف طلب جديد.",
  "error.billing.mediaContentRefused":
    "رفض فحص الأمان في النموذج الطلب أو الصور. غالبًا ما يرفض الأشخاص الحقيقيين والشخصيات المشهورة والعلامات التجارية والعنف ومحتوى البالغين. غيّرها وحاول مرة أخرى. لم تُستخدم أي أرصدة.",
  "error.billing.licenseOneUser": "هذا الترخيص لمستخدم واحد. غيّره إلى Team لإضافة مستخدمين.",
  "error.billing.licensePlanChange": "لا يمكن تغيير هذا الترخيص إلى تلك الخطة. ألغِه واشترِ الخطة الجديدة.",
  "error.billing.noLicense": "لا ترخيص لهذا الحساب.",
  "error.billing.countryRequired": "حدّد بلد الفوترة قبل الدفع. حدّث OpenBot لتفعل ذلك، ثم أعد المحاولة.",
  "error.billing.detailsInvalid": "تحقّق من البلد ورقم ضريبة القيمة المضافة. يجب أن يكون الرقم للبلد المختار.",
  "error.billing.vatIdInvalid":
    "لا يعرف نظام ضريبة القيمة المضافة في الاتحاد الأوروبي هذا الرقم. تحقّق من الرقم أو تابع بدون رقم ضريبي.",
  "error.billing.vatUnavailable": "الدفع غير متاح الآن. أعد المحاولة لاحقًا.",
  "error.billing.invalidRequest": "طلب الفوترة غير صالح.",
  "error.billing.invalidResponse": "استجابة الفوترة غير صالحة.",
  "error.billing.notStripePage": "صفحة الفوترة ليست صفحة Stripe.",
  "error.billing.customServerOfferMissing": "لا توجد خطة للدفع لهذا الخادم.",
  "error.billing.checkoutUnavailable": "لا يمكن بدء الدفع الآن. حاول مرة أخرى بعد دقيقة.",
} as const satisfies PartialTranslation<typeof source>;
