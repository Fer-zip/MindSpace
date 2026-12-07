-- ============================================================================
-- MindSpace - Esquema de Base de Datos (Supabase / PostgreSQL) + Seed Data
-- ============================================================================

-- Habilitar extensión para generación de UUIDs
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Limpiar tablas existentes en orden inverso por dependencias (opcional para reinicios)
DROP TABLE IF EXISTS actividad_ticket CASCADE;
DROP TABLE IF EXISTS tickets CASCADE;
DROP TABLE IF EXISTS notebooks CASCADE;
DROP TABLE IF EXISTS workspace_miembros CASCADE;
DROP TABLE IF EXISTS usuarios CASCADE;
DROP TABLE IF EXISTS workspaces CASCADE;

-- ============================================================================
-- 1. TABLAS
-- ============================================================================

CREATE TABLE workspaces (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    descripcion TEXT,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    color_avatar TEXT NOT NULL DEFAULT '#6366f1'
);

CREATE TABLE workspace_miembros (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_workspace UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    id_usuario UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    rol TEXT NOT NULL CHECK (rol IN ('ADMIN', 'MEMBER', 'VIEWER')),
    UNIQUE (id_workspace, id_usuario)
);

CREATE TABLE notebooks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_workspace UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    titulo TEXT NOT NULL,
    contenido TEXT NOT NULL DEFAULT '',
    resumen TEXT NOT NULL DEFAULT '',
    ultimo_editor_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    ultima_actualizacion TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_workspace UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    id_notebook UUID REFERENCES notebooks(id) ON DELETE SET NULL,
    titulo TEXT NOT NULL,
    descripcion TEXT NOT NULL DEFAULT '',
    estado TEXT NOT NULL DEFAULT 'TODO' CHECK (estado IN ('DRAFT_AI', 'TODO', 'IN_PROGRESS', 'DONE')),
    prioridad TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (prioridad IN ('LOW', 'MEDIUM', 'HIGH')),
    id_asignado UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE actividad_ticket (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_ticket UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    id_usuario UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo_accion TEXT NOT NULL CHECK (
        tipo_accion IN (
            'CREATED',
            'AI_DRAFT_CREATED',
            'AI_APPROVED',
            'STATUS_CHANGED',
            'DUPLICATE_WARNING_OVERRIDE'
        )
    ),
    detalle TEXT NOT NULL DEFAULT '',
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para optimizar consultas frecuentes por workspace y estado
CREATE INDEX idx_workspace_miembros_ws ON workspace_miembros(id_workspace);
CREATE INDEX idx_notebooks_ws ON notebooks(id_workspace);
CREATE INDEX idx_tickets_ws_estado ON tickets(id_workspace, estado);
CREATE INDEX idx_actividad_ticket_id ON actividad_ticket(id_ticket);

-- ============================================================================
-- 2. DATOS SEMILLA (SEED DATA)
-- ============================================================================

DO $$
DECLARE
    v_ws_id UUID := '11111111-1111-1111-1111-111111111111';
    v_ana_id UUID := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
    v_carlos_id UUID := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
    v_elena_id UUID := 'cccccccc-cccc-cccc-cccc-cccccccccccc';
    v_nb_auth_id UUID := 'dddddddd-dddd-dddd-dddd-dddddddddddd';
    v_nb_db_id UUID := 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
    v_ticket_1_id UUID := '10000000-0000-0000-0000-000000000001';
    v_ticket_2_id UUID := '10000000-0000-0000-0000-000000000002';
    v_ticket_3_id UUID := '10000000-0000-0000-0000-000000000003';
BEGIN
    -- Workspace
    INSERT INTO workspaces (id, nombre, descripcion)
    VALUES (
        v_ws_id,
        'Equipo Core - App Móvil',
        'Espacio principal de ingeniería, arquitectura y seguimiento de sprints para la aplicación móvil.'
    );

    -- Usuarios (Modo Demo)
    INSERT INTO usuarios (id, nombre, email, password_hash, color_avatar) VALUES
        (v_ana_id, 'Ana', 'ana@mindspace.dev', '$2b$10$demo_hash_ana', '#8b5cf6'),
        (v_carlos_id, 'Carlos', 'carlos@mindspace.dev', '$2b$10$demo_hash_carlos', '#06b6d4'),
        (v_elena_id, 'Elena', 'elena@mindspace.dev', '$2b$10$demo_hash_elena', '#f59e0b');

    -- Miembros del Workspace con Roles
    INSERT INTO workspace_miembros (id_workspace, id_usuario, rol) VALUES
        (v_ws_id, v_ana_id, 'ADMIN'),
        (v_ws_id, v_carlos_id, 'MEMBER'),
        (v_ws_id, v_elena_id, 'VIEWER');

    -- Notebooks
    INSERT INTO notebooks (id, id_workspace, titulo, contenido, resumen, ultimo_editor_id) VALUES
        (
            v_nb_auth_id,
            v_ws_id,
            '[[Arquitectura-Auth]]',
            E'# Arquitectura de Autenticación\n\n## Decisión Técnica\nEl equipo decidió implementar autenticación basada en **JWT (JSON Web Tokens)** con **Refresh Tokens** rotativos.\n\n## Almacenamiento Seguro\n- El Access Token tiene una vida útil corta (15 minutos) y se envía en memoria/header `Authorization: Bearer`.\n- El **Refresh Token** se almacena exclusivamente en **cookies `HttpOnly`, `Secure` y `SameSite=Strict`** para mitigar ataques XSS.\n\n## Endpoints clave\n- `POST /api/auth/login`\n- `POST /api/auth/refresh`\n- `POST /api/auth/logout`',
            'Autenticación con JWT de corta duración y Refresh Tokens rotativos almacenados en cookies HttpOnly para prevenir XSS.',
            v_ana_id
        ),
        (
            v_nb_db_id,
            v_ws_id,
            '[[ADR-BaseDatos]]',
            E'# ADR-001: Selección de Base de Datos Principal\n\n## Contexto\nNecesitamos soporte relacional estricto para tickets, usuarios y trazabilidad de auditoría, además de despliegue rápido.\n\n## Decisión\nUsar **PostgreSQL (Supabase)** con llaves foráneas explícitas e índices compuestos por `id_workspace` y `estado`.',
            'Uso de PostgreSQL en Supabase como base de datos relacional principal con integridad referencial estricta.',
            v_carlos_id
        );

    -- Tickets Activos (3 tickets requeridos)
    INSERT INTO tickets (id, id_workspace, id_notebook, titulo, descripcion, estado, prioridad, id_asignado) VALUES
        (
            v_ticket_1_id,
            v_ws_id,
            v_nb_auth_id,
            'Implementar middleware de validación JWT en el backend',
            'Crear middleware Express que valide el Access Token JWT en cada petición protegida y gestione la renovación mediante cookie HttpOnly.',
            'IN_PROGRESS',
            'HIGH',
            v_carlos_id
        ),
        (
            v_ticket_2_id,
            v_ws_id,
            v_nb_db_id,
            'Configurar pool de conexiones y migraciones en Supabase',
            'Asegurar el cliente de conexión PostgreSQL en el servidor Node.js con manejo de reintentos y variables de entorno.',
            'TODO',
            'MEDIUM',
            v_ana_id
        ),
        (
            v_ticket_3_id,
            v_ws_id,
            NULL,
            'Definir paleta oscura y tokens de diseño en Tailwind',
            'Configurar tema oscuro base con Shadcn/UI para la interfaz de 3 paneles.',
            'DONE',
            'LOW',
            v_ana_id
        );

    -- Actividad inicial de los tickets
    INSERT INTO actividad_ticket (id_ticket, id_usuario, tipo_accion, detalle) VALUES
        (v_ticket_1_id, v_ana_id, 'CREATED', 'Ticket creado desde [[Arquitectura-Auth]] y asignado a Carlos.'),
        (v_ticket_1_id, v_carlos_id, 'STATUS_CHANGED', 'Estado cambiado de TODO a IN_PROGRESS.'),
        (v_ticket_2_id, v_ana_id, 'CREATED', 'Ticket creado en el tablero.'),
        (v_ticket_3_id, v_ana_id, 'STATUS_CHANGED', 'Ticket completado y marcado como DONE.');
END $$;
