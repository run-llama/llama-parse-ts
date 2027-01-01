// File generated from our OpenAPI spec by Stainless. See CONTRIBUTING.md for details.

import { APIResource } from '../../core/resource';
import { APIPromise } from '../../core/api-promise';
import { PagePromise, PaginatedCursor, type PaginatedCursorParams } from '../../core/pagination';
import { buildHeaders } from '../../internal/headers';
import { RequestOptions } from '../../internal/request-options';
import { path } from '../../internal/utils/path';

export class Grants extends APIResource {
  /**
   * List the grants on an organization and its projects, newest first.
   *
   * Anyone in the organization can list their own grants (`user_id` set to their ID,
   * no `email`). Listing anyone else's needs a role on the organization.
   *
   * @example
   * ```ts
   * // Automatically fetches more pages as needed.
   * for await (const grant of client.organizations.grants.list(
   *   '182bd5e5-6e1a-4fe4-a799-aa6d9a6ab26e',
   * )) {
   *   // ...
   * }
   * ```
   */
  list(
    organizationID: string,
    query: GrantListParams | null | undefined = {},
    options?: RequestOptions,
  ): PagePromise<GrantsPaginatedCursor, Grant> {
    return this._client.getAPIList(
      path`/api/v2/organizations/${organizationID}/grants`,
      PaginatedCursor<Grant>,
      { query, ...options },
    );
  }

  /**
   * Grant a member a role on the organization or one of its projects.
   *
   * Returns 409 when the member already holds a role at that scope; change that
   * grant instead. Needs the `admin` role on the organization: other members get
   * 404, as if it didn't exist, and a project-scoped API key gets 403.
   *
   * @example
   * ```ts
   * const grant = await client.organizations.grants.create(
   *   '182bd5e5-6e1a-4fe4-a799-aa6d9a6ab26e',
   *   { role: 'viewer_v2' },
   * );
   * ```
   */
  create(organizationID: string, body: GrantCreateParams, options?: RequestOptions): APIPromise<Grant> {
    return this._client.post(path`/api/v2/organizations/${organizationID}/grants`, { body, ...options });
  }

  /**
   * Change the role a grant holds.
   *
   * Needs the `admin` role on the organization: other members get 404, as if it
   * didn't exist, and a project-scoped API key gets 403.
   *
   * @example
   * ```ts
   * const grant = await client.organizations.grants.update(
   *   'grant_id',
   *   {
   *     organization_id: '182bd5e5-6e1a-4fe4-a799-aa6d9a6ab26e',
   *     role: 'admin',
   *   },
   * );
   * ```
   */
  update(grantID: string, params: GrantUpdateParams, options?: RequestOptions): APIPromise<Grant> {
    const { organization_id, ...body } = params;
    return this._client.put(path`/api/v2/organizations/${organization_id}/grants/${grantID}`, {
      body,
      ...options,
    });
  }

  /**
   * Delete a grant.
   *
   * Returns 409 when it is the member's last grant in the organization; remove the
   * member instead. Needs the `admin` role on the organization: other members get
   * 404, as if it didn't exist, and a project-scoped API key gets 403.
   *
   * @example
   * ```ts
   * await client.organizations.grants.delete('grant_id', {
   *   organization_id: '182bd5e5-6e1a-4fe4-a799-aa6d9a6ab26e',
   * });
   * ```
   */
  delete(grantID: string, params: GrantDeleteParams, options?: RequestOptions): APIPromise<void> {
    const { organization_id } = params;
    return this._client.delete(path`/api/v2/organizations/${organization_id}/grants/${grantID}`, {
      ...options,
      headers: buildHeaders([{ Accept: '*/*' }, options?.headers]),
    });
  }
}

export type GrantsPaginatedCursor = PaginatedCursor<Grant>;

/**
 * A role one principal holds on an organization or one of its projects.
 */
export interface Grant {
  /**
   * The grant's ID.
   */
  id: string;

  /**
   * When the grant was created.
   */
  created_at: string;

  /**
   * Who holds the role.
   */
  principal: InvitePrincipal | UserPrincipal;

  /**
   * The role held.
   */
  role: 'admin' | 'agent_viewer' | 'viewer' | 'viewer_v2';

  /**
   * Where the role is held.
   */
  scope: OrganizationScope | ProjectScope;

  /**
   * When the grant last changed.
   */
  updated_at: string;
}

/**
 * A pending invitation that holds a grant until someone accepts it.
 */
export interface InvitePrincipal {
  /**
   * The email address the invitation was sent to.
   */
  email: string;

  /**
   * Always `invite`.
   */
  type?: 'invite';
}

/**
 * A grant held on an organization, which covers its projects as its role allows.
 */
export interface OrganizationScope {
  /**
   * The organization's ID.
   */
  organization_id: string;

  /**
   * Always `organization`.
   */
  type?: 'organization';
}

/**
 * A grant held on one project.
 */
export interface ProjectScope {
  /**
   * The project's ID.
   */
  project_id: string;

  /**
   * Always `project`.
   */
  type?: 'project';
}

/**
 * A user who holds a grant.
 */
export interface UserPrincipal {
  /**
   * The user's ID.
   */
  user_id: string;

  /**
   * The user's email address, when known.
   */
  email?: string | null;

  /**
   * Always `user`.
   */
  type?: 'user';
}

export interface GrantListParams extends PaginatedCursorParams {
  /**
   * Only this pending invitation's grants.
   */
  email?: string | null;

  /**
   * Include `total_size`, the count of matching items. Adds latency, so leave it off
   * unless you need it.
   */
  include_total?: boolean;

  /**
   * Only grants on this project.
   */
  project_id?: string | null;

  /**
   * Only grants on the organization, or only grants on its projects.
   */
  scope_type?: 'organization' | 'project' | null;

  /**
   * Only this user's grants.
   */
  user_id?: string | null;
}

export interface GrantCreateParams {
  /**
   * The role to grant.
   */
  role: 'admin' | 'viewer_v2';

  /**
   * A pending invitation's email address. Set this or `user_id`.
   */
  email?: string | null;

  /**
   * The project to grant the role on. Omit it to grant the role on the organization.
   */
  project_id?: string | null;

  /**
   * The member to grant the role to. Set this or `email`.
   */
  user_id?: string | null;
}

export interface GrantUpdateParams {
  /**
   * Path param
   */
  organization_id: string;

  /**
   * Body param: The new role.
   */
  role: 'admin' | 'viewer_v2';
}

export interface GrantDeleteParams {
  organization_id: string;
}

export declare namespace Grants {
  export {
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
