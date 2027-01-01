// File generated from our OpenAPI spec by Stainless. See CONTRIBUTING.md for details.

import { APIResource } from '../../core/resource';
import * as GrantsAPI from './grants';
import {
  Grant,
  GrantCreateParams,
  GrantDeleteParams,
  GrantListParams,
  GrantUpdateParams,
  Grants,
  GrantsPaginatedCursor,
  InvitePrincipal,
  OrganizationScope,
  ProjectScope,
  UserPrincipal,
} from './grants';
import * as UsersAPI from './users';
import { MemberAccess, UserSetAccessParams, Users } from './users';

export class Organizations extends APIResource {
  users: UsersAPI.Users = new UsersAPI.Users(this._client);
  grants: GrantsAPI.Grants = new GrantsAPI.Grants(this._client);
}

Organizations.Users = Users;
Organizations.Grants = Grants;

export declare namespace Organizations {
  export {
    Users as Users,
    type MemberAccess as MemberAccess,
    type UserSetAccessParams as UserSetAccessParams,
  };

  export {
    Grants as Grants,
    type Grant as Grant,
    type InvitePrincipal as InvitePrincipal,
    type OrganizationScope as OrganizationScope,
    type ProjectScope as ProjectScope,
    type UserPrincipal as UserPrincipal,
    type GrantsPaginatedCursor as GrantsPaginatedCursor,
    type GrantListParams as GrantListParams,
    type GrantCreateParams as GrantCreateParams,
    type GrantUpdateParams as GrantUpdateParams,
    type GrantDeleteParams as GrantDeleteParams,
  };
}
