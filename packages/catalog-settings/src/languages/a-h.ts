// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { configGuideIn } from "../docs.ts";
import type { Labels } from "../labels.ts";

// The screen in the languages whose names begin with a to h.

/**
 * The screen in Arabic. A name the sentence takes in is left-to-right text in
 * a right-to-left sentence: it stands between U+2068 and U+2069, which set it
 * apart, so it keeps its place.
 */
const ar: Labels = {
	providers: "المزوّدون",
	roles: "تعيين النماذج",
	defaultRole: "الافتراضي",
	chooseProvider: "اختر مزوّدًا",
	chooseModel: "اختر نموذجًا",
	unset: "غير محدّد",
	name: "الاسم",
	apiKey: "مفتاح API",
	headers: "الترويسات",
	headerName: "اسم الترويسة",
	headerValue: "قيمة الترويسة",
	addHeader: "إضافة ترويسة",
	removeHeader: "إزالة هذه الترويسة",
	addProvider: "إضافة مزوّد",
	save: "حفظ",
	cancel: "إلغاء",
	remove: "حذف",
	removeSure: (name) => `هل تريد حذف المزوّد «\u2068${name}\u2069»؟ لا يمكن التراجع عن هذا الإجراء.`,
	editAsJson: "تعديل بتنسيق JSON",
	configGuide: "أمثلة",
	configGuideUrl: configGuideIn("ar"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "مطلوب";
		}
		if (kind === "taken") {
			return "يوجد بالفعل مزوّد بهذا الاسم";
		}
		return field === "name" ? "لا يمكن أن يحتوي الاسم على «:»" : "هذا ليس عنوان URL";
	},
	failed: (reason) => `تعذّرت قراءة الإعدادات. \u2068${reason}\u2069`,
};

/** The screen in German. */
const de: Labels = {
	providers: "Anbieter",
	roles: "Modellzuweisung",
	defaultRole: "Standard",
	chooseProvider: "Anbieter wählen",
	chooseModel: "Modell wählen",
	unset: "Nicht festgelegt",
	name: "Name",
	apiKey: "API-Schlüssel",
	headers: "Header",
	headerName: "Header-Name",
	headerValue: "Header-Wert",
	addHeader: "Header hinzufügen",
	removeHeader: "Diesen Header entfernen",
	addProvider: "Anbieter hinzufügen",
	save: "Speichern",
	cancel: "Abbrechen",
	remove: "Löschen",
	removeSure: (name) => `Den Anbieter „${name}“ löschen? Das lässt sich nicht rückgängig machen.`,
	editAsJson: "Als JSON bearbeiten",
	configGuide: "Beispiele",
	configGuideUrl: configGuideIn("de"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "Erforderlich";
		}
		if (kind === "taken") {
			return "Ein Anbieter mit diesem Namen existiert bereits";
		}
		return field === "name" ? "Ein Name darf keinen Doppelpunkt enthalten" : "Keine URL";
	},
	failed: (reason) => `Die Einstellungen konnten nicht gelesen werden. ${reason}`,
};

/** The screen in English. */
const en: Labels = {
	providers: "Providers",
	roles: "Model assignments",
	defaultRole: "Default",
	chooseProvider: "Choose a provider",
	chooseModel: "Choose a model",
	unset: "Not set",
	name: "Name",
	apiKey: "API key",
	headers: "Headers",
	headerName: "Header name",
	headerValue: "Header value",
	addHeader: "Add a header",
	removeHeader: "Remove this header",
	addProvider: "Add a provider",
	save: "Save",
	cancel: "Cancel",
	remove: "Delete",
	removeSure: (name) => `Delete the provider "${name}"? This cannot be undone.`,
	editAsJson: "Edit as JSON",
	configGuide: "Examples",
	configGuideUrl: configGuideIn("en"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "Required";
		}
		if (kind === "taken") {
			return "A provider with this name already exists";
		}
		return field === "name" ? 'A name cannot contain ":"' : "Not a URL";
	},
	failed: (reason) => `The settings could not be read. ${reason}`,
};

/** The screen in Spanish. */
const es: Labels = {
	providers: "Proveedores",
	roles: "Asignación de modelos",
	defaultRole: "Predeterminado",
	chooseProvider: "Elegir un proveedor",
	chooseModel: "Elegir un modelo",
	unset: "Sin definir",
	name: "Nombre",
	apiKey: "Clave de API",
	headers: "Cabeceras",
	headerName: "Nombre de la cabecera",
	headerValue: "Valor de la cabecera",
	addHeader: "Añadir cabecera",
	removeHeader: "Quitar esta cabecera",
	addProvider: "Añadir proveedor",
	save: "Guardar",
	cancel: "Cancelar",
	remove: "Eliminar",
	removeSure: (name) => `¿Eliminar el proveedor «${name}»? Esta acción no se puede deshacer.`,
	editAsJson: "Editar como JSON",
	configGuide: "Ejemplos",
	configGuideUrl: configGuideIn("es"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "Obligatorio";
		}
		if (kind === "taken") {
			return "Ya existe un proveedor con este nombre";
		}
		return field === "name" ? "Un nombre no puede contener «:»" : "No es una URL";
	},
	failed: (reason) => `No se pudieron leer los ajustes. ${reason}`,
};

/**
 * The screen in Persian. A name the sentence takes in is left-to-right text in
 * a right-to-left sentence: it stands between U+2068 and U+2069, which set it
 * apart, so it keeps its place.
 */
const fa: Labels = {
	providers: "ارائه‌دهندگان",
	roles: "تخصیص مدل",
	defaultRole: "پیش‌فرض",
	chooseProvider: "انتخاب ارائه‌دهنده",
	chooseModel: "انتخاب مدل",
	unset: "تنظیم نشده",
	name: "نام",
	apiKey: "کلید API",
	headers: "هدرها",
	headerName: "نام هدر",
	headerValue: "مقدار هدر",
	addHeader: "افزودن هدر",
	removeHeader: "حذف این هدر",
	addProvider: "افزودن ارائه‌دهنده",
	save: "ذخیره",
	cancel: "انصراف",
	remove: "حذف",
	removeSure: (name) => `ارائه‌دهندهٔ «\u2068${name}\u2069» حذف شود؟ این کار قابل بازگشت نیست.`,
	editAsJson: "ویرایش به‌صورت JSON",
	configGuide: "نمونه‌ها",
	configGuideUrl: configGuideIn("fa"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "الزامی";
		}
		if (kind === "taken") {
			return "ارائه‌دهنده‌ای با این نام از قبل وجود دارد";
		}
		return field === "name" ? "نام نمی‌تواند شامل «:» باشد" : "این یک URL نیست";
	},
	failed: (reason) => `خواندن تنظیمات ممکن نشد. \u2068${reason}\u2069`,
};

/** The screen in French. */
const fr: Labels = {
	providers: "Fournisseurs",
	roles: "Attribution des modèles",
	defaultRole: "Par défaut",
	chooseProvider: "Choisir un fournisseur",
	chooseModel: "Choisir un modèle",
	unset: "Non défini",
	name: "Nom",
	apiKey: "Clé d'API",
	headers: "En-têtes",
	headerName: "Nom de l'en-tête",
	headerValue: "Valeur de l'en-tête",
	addHeader: "Ajouter un en-tête",
	removeHeader: "Retirer cet en-tête",
	addProvider: "Ajouter un fournisseur",
	save: "Enregistrer",
	cancel: "Annuler",
	remove: "Supprimer",
	removeSure: (name) => `Supprimer le fournisseur « ${name} » ? Cette action est irréversible.`,
	editAsJson: "Modifier en JSON",
	configGuide: "Exemples",
	configGuideUrl: configGuideIn("fr"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "Obligatoire";
		}
		if (kind === "taken") {
			return "Un fournisseur de ce nom existe déjà";
		}
		return field === "name" ? "Un nom ne peut pas contenir « : »" : "Ce n'est pas une URL";
	},
	failed: (reason) => `Impossible de lire les réglages. ${reason}`,
};

/**
 * The screen in Hebrew. A name the sentence takes in is left-to-right text in
 * a right-to-left sentence: it stands between U+2068 and U+2069, which set it
 * apart, so it keeps its place.
 */
const he: Labels = {
	providers: "ספקים",
	roles: "הקצאת מודלים",
	defaultRole: "ברירת מחדל",
	chooseProvider: "בחירת ספק",
	chooseModel: "בחירת מודל",
	unset: "לא הוגדר",
	name: "שם",
	apiKey: "מפתח API",
	headers: "כותרות",
	headerName: "שם הכותרת",
	headerValue: "ערך הכותרת",
	addHeader: "הוספת כותרת",
	removeHeader: "הסרת הכותרת הזו",
	addProvider: "הוספת ספק",
	save: "שמירה",
	cancel: "ביטול",
	remove: "מחיקה",
	removeSure: (name) => `למחוק את הספק "\u2068${name}\u2069"? פעולה זו אינה ניתנת לביטול.`,
	editAsJson: "עריכה כ‑JSON",
	configGuide: "דוגמאות",
	configGuideUrl: configGuideIn("he"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "שדה חובה";
		}
		if (kind === "taken") {
			return "כבר קיים ספק בשם הזה";
		}
		return field === "name" ? 'שם לא יכול להכיל ":"' : "זו לא כתובת URL";
	},
	failed: (reason) => `לא ניתן לקרוא את ההגדרות. \u2068${reason}\u2069`,
};

export { ar, de, en, es, fa, fr, he };
