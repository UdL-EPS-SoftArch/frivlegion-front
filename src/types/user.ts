import { Resource } from "halfred";
import { HalLinks } from "./api";

export interface AuthorityEntity {
    authority: string;
}

export interface UserEntity {
    id?: number | string;
    uri?: string;
    username: string;
    email?: string;
    password?: string;
    createdAt?: string;
    roles?: string[];
    authorities?: AuthorityEntity[];
    _links?: HalLinks;
}

export type User = UserEntity & Resource;
