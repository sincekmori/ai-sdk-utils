// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { configGuideIn } from "../docs.ts";
import type { Labels } from "../labels.ts";

// The screen in the languages whose names begin with r to z.

/** The screen in Russian. */
const ru: Labels = {
	providers: "Провайдеры",
	roles: "Назначение моделей",
	defaultRole: "По умолчанию",
	chooseProvider: "Выбрать провайдера",
	chooseModel: "Выбрать модель",
	unset: "Не задано",
	name: "Название",
	apiKey: "Ключ API",
	headers: "Заголовки",
	headerName: "Имя заголовка",
	headerValue: "Значение заголовка",
	addHeader: "Добавить заголовок",
	removeHeader: "Убрать этот заголовок",
	addProvider: "Добавить провайдера",
	save: "Сохранить",
	cancel: "Отмена",
	remove: "Удалить",
	removeSure: (name) => `Удалить провайдера «${name}»? Это действие нельзя отменить.`,
	editAsJson: "Изменить в формате JSON",
	configGuide: "Примеры",
	configGuideUrl: configGuideIn("ru"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "Обязательное поле";
		}
		if (kind === "taken") {
			return "Провайдер с таким названием уже существует";
		}
		return field === "name" ? "Название не может содержать «:»" : "Это не URL";
	},
	failed: (reason) => `Не удалось прочитать настройки. ${reason}`,
};

/** The screen in Thai. */
const th: Labels = {
	providers: "ผู้ให้บริการ",
	roles: "การกำหนดโมเดล",
	defaultRole: "ค่าเริ่มต้น",
	chooseProvider: "เลือกผู้ให้บริการ",
	chooseModel: "เลือกโมเดล",
	unset: "ไม่ได้กำหนด",
	name: "ชื่อ",
	apiKey: "คีย์ API",
	headers: "เฮดเดอร์",
	headerName: "ชื่อเฮดเดอร์",
	headerValue: "ค่าเฮดเดอร์",
	addHeader: "เพิ่มเฮดเดอร์",
	removeHeader: "นำเฮดเดอร์นี้ออก",
	addProvider: "เพิ่มผู้ให้บริการ",
	save: "บันทึก",
	cancel: "ยกเลิก",
	remove: "ลบ",
	removeSure: (name) => `ลบผู้ให้บริการ "${name}" หรือไม่ การดำเนินการนี้ไม่สามารถย้อนกลับได้`,
	editAsJson: "แก้ไขเป็น JSON",
	configGuide: "ตัวอย่าง",
	configGuideUrl: configGuideIn("th"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "จำเป็นต้องกรอก";
		}
		if (kind === "taken") {
			return "มีผู้ให้บริการชื่อนี้อยู่แล้ว";
		}
		return field === "name" ? 'ชื่อต้องไม่มี ":"' : "ไม่ใช่ URL";
	},
	failed: (reason) => `อ่านการตั้งค่าไม่ได้ ${reason}`,
};

/** The screen in Turkish. */
const tr: Labels = {
	providers: "Sağlayıcılar",
	roles: "Model atamaları",
	defaultRole: "Varsayılan",
	chooseProvider: "Bir sağlayıcı seç",
	chooseModel: "Bir model seç",
	unset: "Ayarlanmadı",
	name: "Ad",
	apiKey: "API anahtarı",
	headers: "Başlıklar",
	headerName: "Başlık adı",
	headerValue: "Başlık değeri",
	addHeader: "Başlık ekle",
	removeHeader: "Bu başlığı kaldır",
	addProvider: "Sağlayıcı ekle",
	save: "Kaydet",
	cancel: "İptal",
	remove: "Sil",
	removeSure: (name) => `"${name}" sağlayıcısı silinsin mi? Bu işlem geri alınamaz.`,
	editAsJson: "JSON olarak düzenle",
	configGuide: "Örnekler",
	configGuideUrl: configGuideIn("tr"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "Zorunlu";
		}
		if (kind === "taken") {
			return "Bu adda bir sağlayıcı zaten var";
		}
		return field === "name" ? 'Ad ":" içeremez' : "Bu bir URL değil";
	},
	failed: (reason) => `Ayarlar okunamadı. ${reason}`,
};

/** The screen in Vietnamese. */
const vi: Labels = {
	providers: "Nhà cung cấp",
	roles: "Gán mô hình",
	defaultRole: "Mặc định",
	chooseProvider: "Chọn nhà cung cấp",
	chooseModel: "Chọn mô hình",
	unset: "Chưa chọn",
	name: "Tên",
	apiKey: "Khóa API",
	headers: "Header",
	headerName: "Tên header",
	headerValue: "Giá trị header",
	addHeader: "Thêm header",
	removeHeader: "Bỏ header này",
	addProvider: "Thêm nhà cung cấp",
	save: "Lưu",
	cancel: "Hủy",
	remove: "Xóa",
	removeSure: (name) => `Xóa nhà cung cấp "${name}"? Hành động này không thể hoàn tác.`,
	editAsJson: "Sửa dưới dạng JSON",
	configGuide: "Ví dụ",
	configGuideUrl: configGuideIn("vi"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "Bắt buộc";
		}
		if (kind === "taken") {
			return "Đã có nhà cung cấp cùng tên";
		}
		return field === "name" ? 'Tên không được chứa ":"' : "Không phải URL";
	},
	failed: (reason) => `Không đọc được cài đặt. ${reason}`,
};

/** The screen in Simplified Chinese. */
const zhHans: Labels = {
	providers: "提供商",
	roles: "模型分配",
	defaultRole: "默认",
	chooseProvider: "选择提供商",
	chooseModel: "选择模型",
	unset: "未设置",
	name: "名称",
	apiKey: "API 密钥",
	headers: "请求头",
	headerName: "请求头名称",
	headerValue: "请求头值",
	addHeader: "添加请求头",
	removeHeader: "移除此请求头",
	addProvider: "添加提供商",
	save: "保存",
	cancel: "取消",
	remove: "删除",
	removeSure: (name) => `要删除提供商“${name}”吗？此操作无法撤销。`,
	editAsJson: "以 JSON 编辑",
	configGuide: "配置示例",
	configGuideUrl: configGuideIn("zh-hans"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "必填";
		}
		if (kind === "taken") {
			return "已存在同名的提供商";
		}
		return field === "name" ? "名称不能包含“:”" : "URL 格式不正确";
	},
	failed: (reason) => `无法读取设置。${reason}`,
};

/** The screen in Traditional Chinese, in the words Taiwan uses. */
const zhHant: Labels = {
	providers: "供應商",
	roles: "模型指派",
	defaultRole: "預設",
	chooseProvider: "選擇供應商",
	chooseModel: "選擇模型",
	unset: "未設定",
	name: "名稱",
	apiKey: "API 金鑰",
	headers: "標頭",
	headerName: "標頭名稱",
	headerValue: "標頭值",
	addHeader: "新增標頭",
	removeHeader: "移除此標頭",
	addProvider: "新增供應商",
	save: "儲存",
	cancel: "取消",
	remove: "刪除",
	removeSure: (name) => `要刪除供應商「${name}」嗎？此操作無法復原。`,
	editAsJson: "以 JSON 編輯",
	configGuide: "設定範例",
	configGuideUrl: configGuideIn("zh-hant"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "必填";
		}
		if (kind === "taken") {
			return "已存在同名的供應商";
		}
		return field === "name" ? "名稱不能包含「:」" : "URL 格式不正確";
	},
	failed: (reason) => `無法讀取設定。${reason}`,
};

export { ru, th, tr, vi, zhHans, zhHant };
