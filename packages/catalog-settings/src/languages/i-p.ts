// Copyright 2026 Shinsuke Mori
// SPDX-License-Identifier: Apache-2.0

import { configGuideIn } from "../docs.ts";
import type { Labels } from "../labels.ts";

// The screen in the languages whose names begin with i to p.

/** The screen in Indonesian. */
const id: Labels = {
	providers: "Penyedia",
	roles: "Penetapan model",
	defaultRole: "Bawaan",
	chooseProvider: "Pilih penyedia",
	chooseModel: "Pilih model",
	unset: "Belum diatur",
	name: "Nama",
	apiKey: "Kunci API",
	headers: "Header",
	headerName: "Nama header",
	headerValue: "Nilai header",
	addHeader: "Tambah header",
	removeHeader: "Hapus header ini",
	addProvider: "Tambah penyedia",
	save: "Simpan",
	cancel: "Batal",
	remove: "Hapus",
	removeSure: (name) => `Hapus penyedia "${name}"? Tindakan ini tidak bisa dibatalkan.`,
	editAsJson: "Sunting sebagai JSON",
	configGuide: "Contoh",
	configGuideUrl: configGuideIn("id"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "Wajib diisi";
		}
		if (kind === "taken") {
			return "Penyedia dengan nama ini sudah ada";
		}
		return field === "name" ? 'Nama tidak boleh mengandung ":"' : "Bukan URL";
	},
	failed: (reason) => `Pengaturan tidak dapat dibaca. ${reason}`,
};

/** The screen in Italian. */
const it: Labels = {
	providers: "Provider",
	roles: "Assegnazione dei modelli",
	defaultRole: "Predefinito",
	chooseProvider: "Scegli un provider",
	chooseModel: "Scegli un modello",
	unset: "Non impostato",
	name: "Nome",
	apiKey: "Chiave API",
	headers: "Intestazioni",
	headerName: "Nome dell'intestazione",
	headerValue: "Valore dell'intestazione",
	addHeader: "Aggiungi intestazione",
	removeHeader: "Rimuovi questa intestazione",
	addProvider: "Aggiungi provider",
	save: "Salva",
	cancel: "Annulla",
	remove: "Elimina",
	removeSure: (name) => `Eliminare il provider "${name}"? L'operazione non può essere annullata.`,
	editAsJson: "Modifica come JSON",
	configGuide: "Esempi",
	configGuideUrl: configGuideIn("it"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "Obbligatorio";
		}
		if (kind === "taken") {
			return "Esiste già un provider con questo nome";
		}
		return field === "name" ? 'Un nome non può contenere ":"' : "Non è un URL";
	},
	failed: (reason) => `Impossibile leggere le impostazioni. ${reason}`,
};

/** The screen in Japanese. */
const ja: Labels = {
	providers: "プロバイダー",
	roles: "モデルの割り当て",
	defaultRole: "既定",
	chooseProvider: "プロバイダーを選ぶ",
	chooseModel: "モデルを選ぶ",
	unset: "未選択",
	name: "名前",
	apiKey: "API キー",
	headers: "ヘッダー",
	headerName: "ヘッダーの名前",
	headerValue: "ヘッダーの値",
	addHeader: "ヘッダーを追加",
	removeHeader: "このヘッダーを削除",
	addProvider: "プロバイダーを追加",
	save: "保存",
	cancel: "キャンセル",
	remove: "削除",
	removeSure: (name) => `プロバイダー「${name}」を削除しますか？この操作は元に戻せません。`,
	editAsJson: "JSON で編集",
	configGuide: "設定例",
	configGuideUrl: configGuideIn("ja"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "入力してください";
		}
		if (kind === "taken") {
			return "同じ名前のプロバイダーが既にあります";
		}
		return field === "name" ? "「:」は使えません" : "URL の形になっていません";
	},
	failed: (reason) => `設定を読み込めませんでした。${reason}`,
};

/** The screen in Korean. */
const ko: Labels = {
	providers: "제공업체",
	roles: "모델 지정",
	defaultRole: "기본",
	chooseProvider: "제공업체 선택",
	chooseModel: "모델 선택",
	unset: "선택 안 함",
	name: "이름",
	apiKey: "API 키",
	headers: "헤더",
	headerName: "헤더 이름",
	headerValue: "헤더 값",
	addHeader: "헤더 추가",
	removeHeader: "이 헤더 삭제",
	addProvider: "제공업체 추가",
	save: "저장",
	cancel: "취소",
	remove: "삭제",
	removeSure: (name) => `제공업체 "${name}"을(를) 삭제할까요? 이 작업은 되돌릴 수 없습니다.`,
	editAsJson: "JSON으로 편집",
	configGuide: "설정 예시",
	configGuideUrl: configGuideIn("ko"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "필수 항목입니다";
		}
		if (kind === "taken") {
			return "같은 이름의 제공업체가 이미 있습니다";
		}
		return field === "name" ? '이름에 ":"을 사용할 수 없습니다' : "URL 형식이 아닙니다";
	},
	failed: (reason) => `설정을 읽을 수 없습니다. ${reason}`,
};

/** The screen in Polish. */
const pl: Labels = {
	providers: "Dostawcy",
	roles: "Przypisanie modeli",
	defaultRole: "Domyślny",
	chooseProvider: "Wybierz dostawcę",
	chooseModel: "Wybierz model",
	unset: "Nie ustawiono",
	name: "Nazwa",
	apiKey: "Klucz API",
	headers: "Nagłówki",
	headerName: "Nazwa nagłówka",
	headerValue: "Wartość nagłówka",
	addHeader: "Dodaj nagłówek",
	removeHeader: "Usuń ten nagłówek",
	addProvider: "Dodaj dostawcę",
	save: "Zapisz",
	cancel: "Anuluj",
	remove: "Usuń",
	removeSure: (name) => `Usunąć dostawcę „${name}”? Tej operacji nie można cofnąć.`,
	editAsJson: "Edytuj jako JSON",
	configGuide: "Przykłady",
	configGuideUrl: configGuideIn("pl"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "Wymagane";
		}
		if (kind === "taken") {
			return "Dostawca o tej nazwie już istnieje";
		}
		return field === "name" ? "Nazwa nie może zawierać „:”" : "To nie jest URL";
	},
	failed: (reason) => `Nie udało się odczytać ustawień. ${reason}`,
};

/** The screen in Brazilian Portuguese. */
const ptBR: Labels = {
	providers: "Provedores",
	roles: "Atribuição de modelos",
	defaultRole: "Padrão",
	chooseProvider: "Escolher um provedor",
	chooseModel: "Escolher um modelo",
	unset: "Não definido",
	name: "Nome",
	apiKey: "Chave de API",
	headers: "Cabeçalhos",
	headerName: "Nome do cabeçalho",
	headerValue: "Valor do cabeçalho",
	addHeader: "Adicionar cabeçalho",
	removeHeader: "Remover este cabeçalho",
	addProvider: "Adicionar provedor",
	save: "Salvar",
	cancel: "Cancelar",
	remove: "Excluir",
	removeSure: (name) => `Excluir o provedor "${name}"? Esta ação não pode ser desfeita.`,
	editAsJson: "Editar como JSON",
	configGuide: "Exemplos",
	configGuideUrl: configGuideIn("pt-br"),
	problem: (field, kind) => {
		if (kind === "required") {
			return "Obrigatório";
		}
		if (kind === "taken") {
			return "Já existe um provedor com este nome";
		}
		return field === "name" ? 'Um nome não pode conter ":"' : "Não é uma URL";
	},
	failed: (reason) => `Não foi possível ler as configurações. ${reason}`,
};

export { id, it, ja, ko, pl, ptBR };
