import { API_BASE_URL, getHal, mergeHal, mergeHalArray, postHal } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import { Record } from "@/types/record";
import {User} from "@/types/user";

export type RecordPage = {
    records: Record[];
    totalPages: number;
    hasPrevious: boolean;
    hasNext: boolean;
};

/**
 * Spring Data REST resolves an association search parameter (`findByOwnedBy?user=`) from the
 * associated resource's URI. Send the absolute URI, which is the documented form (older versions
 * rejected the relative `/players/{id}`): the player's HAL self link, or API_BASE_URL + uri.
 */
export function getOwnerUri(owner: User): string {
    const selfHref =
        (typeof owner.link === "function" && owner.link("self")?.href) ||
        owner._links?.self?.href;
    if (selfHref) {
        return selfHref;
    }
    if (owner.uri) {
        return owner.uri.startsWith("http") ? owner.uri : `${API_BASE_URL}${owner.uri}`;
    }
    throw new Error("Cannot search records: the owner has no URI");
}

export class RecordService {
    constructor(private authProvider: AuthProvider) {
    }

    private async fetchRecordPage(path: string): Promise<RecordPage> {
        const resource = await getHal(path, this.authProvider);
        const metadata = resource.original().page ?? {};
        return {
            records: mergeHalArray<Record>(resource.embeddedArray('records') || []),
            totalPages: metadata.totalPages ?? 1,
            hasPrevious: !!resource.link('prev'),
            hasNext: !!resource.link('next'),
        };
    }

    async getRecords(page: number = 0, size: number = 5): Promise<RecordPage> {
        return this.fetchRecordPage(`/records?page=${page}&size=${size}`);
    }

    async getRecordById(id: string): Promise<Record> {
        const resource = await getHal(`/records/${id}`, this.authProvider);
        return mergeHal<Record>(resource);
    }

    async getRecordsByOwnedBy(owner: User, page: number = 0, size: number = 5): Promise<RecordPage> {
        return this.fetchRecordPage(
            `/records/search/findByOwnedBy?user=${encodeURIComponent(getOwnerUri(owner))}&page=${page}&size=${size}&sort=id,desc`);
    }

    async createRecord(record: Record): Promise<Record> {
        const resource = await postHal('/records', record, this.authProvider);
        return mergeHal<Record>(resource);
    }

    async getRecordRelation<T>(record: Record, relation: string): Promise<T> {
        const resource = await getHal(record.link(relation).href, this.authProvider);
        return mergeHal<T>(resource);
    }
}
