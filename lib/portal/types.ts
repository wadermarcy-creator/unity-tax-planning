export type PortalRole = "admin" | "client" | "professional";
export type PortalEntity = { id: string; name: string; role: PortalRole };
export type PortalContext = {
  userId: string;
  displayName: string;
  kind: PortalRole;
  entities: PortalEntity[];
};
export type PortalProps = {
  entityId: string;
  role: PortalRole;
  userId: string;
  displayName: string;
};
