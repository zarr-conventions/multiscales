# Multiscales Attribute Extension for Zarr

- **UUID**: d35379db-88df-4056-af3a-620245f8e347
- **Name**: multiscales
- **Schema URL**: "https://raw.githubusercontent.com/zarr-conventions/multiscales/refs/tags/v0.1/schema.json"
- **Spec URL**: "https://github.com/zarr-conventions/multiscales/blob/v0.1/README.md"
- **Extension Maturity Classification**: Pilot
- **Owner**: @emmanuelmathot, @maxrjones, @d-v-b

## Description

This specification defines a JSON object that encodes multiscale pyramid information for data stored in Zarr groups under the `multiscales` key in the attributes of Zarr groups. This is a domain-agnostic specification that describes the hierarchical layout of Zarr groups representing different resolution levels and the transformations between them.

- Examples:
  - [Simple Power-of-2 Pyramid](examples/power-of-2-pyramid.json)
  - [Custom Pyramid Levels](examples/custom-pyramid-levels.json)
  - [Array-based Pyramid](examples/array-based-pyramid.json)
  - [Sentinel-2 Multi-resolution](examples/sentinel-2-multiresolution.json)
  - [DEM Multi-resolution with Upsampling](examples/dem-multiresolution.json)
  - [Geospatial Pyramid with spatial and proj](examples/geospatial-pyramid.json)

## Motivation

- Provides standardized multiscale pyramid encoding applicable across domains (geospatial, bioimaging, etc.)
- Supports flexible resampling schemes for both downsampling and upsampling
- Explicitly captures scale and translation transformations induced by resampling operations
- Enables optimized data access patterns for visualization and analysis at different scales
- Composable with domain-specific metadata (e.g., spatial and proj for geospatial coordinate information)

## Background

This specification emerged from discussions between the geospatial and bioimaging communities about multiscale data representation in Zarr. While both domains need multiscale pyramids, they differ in how spatial metadata is handled:

- **Bioimaging** (OME-NGFF): Multiscale metadata includes all spatial transformation information
- **Geospatial**: Coordinate Reference System (CRS) information is typically separate from multiscale metadata

This generic specification captures the **transformation induced by resampling** (scale and translation), allowing domain-specific extensions to provide additional spatial metadata as needed. The specification supports both downsampling (lower resolution) and upsampling (higher resolution) use cases.

## Inheritance Model

The `multiscales` key is defined at the group level and applies to the hierarchical structure within that group. There is no inheritance of `multiscales` metadata from parent groups to child groups. Each multiscale group defines its own pyramid structure independently.

## Convention Registration

The convention must be registered in `zarr_conventions`:

```json
{
  "zarr_conventions": [
    {
      "schema_url": "https://raw.githubusercontent.com/zarr-conventions/multiscales/refs/tags/v0.1/schema.json",
      "spec_url": "https://github.com/zarr-conventions/multiscales/blob/v0.1/README.md",
      "uuid": "d35379db-88df-4056-af3a-620245f8e347",
      "name": "multiscales",
      "description": "Multiscale layout of zarr datasets"
    }
  ]
}
```

The [Zarr Conventions Specification](https://github.com/zarr-conventions/zarr-conventions-spec) defines the Convention Metadata Object and how a reader identifies the convention.

## Configuration

The configuration in the Zarr convention metadata can be used in these parts of the Zarr hierarchy:

- [x] Group
- [ ] Array

|                       | Type       | Description                                        | Required     | Reference                               |
| --------------------- | ---------- | -------------------------------------------------- | ------------ | --------------------------------------- |
| **layout**            | `object[]` | Array of objects representing the pyramid layout   | &#10003; Yes | [layout](#layout)                       |
| **resampling_method** | `string`   | Default resampling method used for resampling data | No           | [resampling_method](#resampling_method) |

### Field Details

Additional properties are allowed. Names without a namespace prefix are reserved (see [Versioning and Compatibility](#versioning-and-compatibility)).

#### layout

Array of objects representing the pyramid layout and transformation relationships

- **Type**: `object[]`
- **Required**: &#10003; Yes

This field SHALL describe the pyramid hierarchy with an array of objects representing each resolution level. See the [Layout Object](#layout-object) section below for details.

Each level can optionally reference another level via `derived_from`, establishing a directed graph of resolution relationships. Levels can be derived through either downsampling (scale > 1.0) or upsampling (scale < 1.0) from their source asset.

The `transform` object on each level describes the coordinate transformation between resolution levels. See the [Transform Object](#transform-object) section for details on how to specify transformations.

### Layout Object

Each object in the layout array represents a single resolution level with the following properties:

|                       | Type     | Description                                                                                                                                                                                                              | Required                                    |
| --------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| **asset**             | `string` | Path to the Zarr group or array for this resolution level. Can be a simple name (e.g., `"0"`) for a child group, or a path with `/` separator for nested groups or arrays (e.g., `"0/data"` for an array within a group) | &#10003; Yes                                |
| **derived_from**      | `string` | Path to the source Zarr group or array used to generate this level. Uses the same path syntax as `asset` with `/` separator for nested resources                                                                         | No                                          |
| **transform**         | `object` | Transformation parameters describing the coordinate transformation for this level. See [Transform Object](#transform-object) for details                                                                                 | &#10003; Yes (if `derived_from` is present) |
| **resampling_method** | `string` | Resampling method for this specific level                                                                                                                                                                                | No                                          |

Additional properties are allowed. Names without a namespace prefix are reserved (see [Versioning and Compatibility](#versioning-and-compatibility)).

### Asset Path Syntax

The `asset` and `derived_from` fields use Zarr path nomenclature to reference groups or arrays within the multiscale hierarchy. Paths follow these conventions:

#### Path Format

- **Simple name**: References a direct child group or array (e.g., `"0"`, `"level1"`, `"full"`)
- **Path with `/` separator**: References nested groups or arrays (e.g., `"0/data"`, `"level1/array"`)
- **Relative paths**: All paths are relative to the group containing the `multiscales` metadata. Relative paths cannot start with `/` or refer to parent directories (`..`).

#### Common Patterns

**Group-based layout** (most common):

```json
{
  "layout": [
    { "asset": "0", "transform": { "scale": [1.0, 1.0] } },
    { "asset": "1", "derived_from": "0", "transform": { "scale": [2.0, 2.0] } }
  ]
}
```

Structure:

```text
multiscales/
├── 0/           # Referenced by asset: "0"
│   └── data
└── 1/           # Referenced by asset: "1"
    └── data
```

**Direct array layout** (COG-style):

```json
{
  "layout": [
    { "asset": "0", "transform": { "scale": [1.0, 1.0] } },
    { "asset": "1", "derived_from": "0", "transform": { "scale": [2.0, 2.0] } }
  ]
}
```

Structure:

```text
multiscales/
├── 0            # Zarr Array referenced by asset: "0"
└── 1            # Zarr Array referenced by asset: "1"
```

This pattern is a natural translation of COG (Cloud Optimized GeoTIFF) overviews to Zarr, where each level is stored as a separate array.

**Nested array layout**:

```json
{
  "layout": [
    { "asset": "0/data", "transform": { "scale": [1.0, 1.0] } },
    {
      "asset": "1/data",
      "derived_from": "0/data",
      "transform": { "scale": [2.0, 2.0] }
    }
  ]
}
```

Structure:

```text
multiscales/
├── 0/
│   └── data     # Referenced by asset: "0/data"
└── 1/
    └── data     # Referenced by asset: "1/data"
```

**Nested group layout**:

```json
{
  "layout": [
    { "asset": "resolutions/full", "transform": { "scale": [1.0, 1.0] } },
    {
      "asset": "resolutions/half",
      "derived_from": "resolutions/full",
      "transform": { "scale": [2.0, 2.0] }
    }
  ]
}
```

Structure:

```text
multiscales/
└── resolutions/
    ├── full/    # Referenced by asset: "resolutions/full"
    │   └── data
    └── half/    # Referenced by asset: "resolutions/half"
        └── data
```

#### Best Practices

- **Consistency**: Use the same referencing style (group or array) throughout a layout
- **Clarity**: For array-based layouts, include the full path to the array (e.g., `"0/data"`)
- **Compatibility**: Group-based layouts are more common and may have better tool support

### Transform Object

The `transform` object provides a flexible mechanism to describe **relative** coordinate transformations between resolution levels. This object contains parameters that describe how to transform array positions from the current level to the source level (`derived_from`).

#### Relative Transformations (inside `transform` object)

For general-purpose transformations, the `transform` object MAY contain:

|                 | Type       | Description                                                                                                                   | Required |
| --------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------- | -------- |
| **scale**       | `number[]` | Array of scale factors per axis describing the coordinate transformation from this level to the source level (`derived_from`) | No       |
| **translation** | `number[]` | Array of translation offsets per axis, added after the scaling, in the array positions of the source level (`derived_from`)   | No       |

**Example:**

```json
{
  "asset": "1",
  "derived_from": "0",
  "transform": {
    "scale": [2.0, 2.0],
    "translation": [0.5, 0.5]
  }
}
```

The values are relative to the level named in `derived_from`, not to the full-resolution level. In a chain where each level is derived from the previous one at half the resolution, every level has the same `scale` (for example `[2.0, 2.0]`). See [array-based-pyramid.json](examples/array-based-pyramid.json).

#### Absolute Positioning (outside `transform` object)

Absolute positioning information, such as geospatial coordinates, should be placed at the layout entry level, NOT inside the `transform` object. This makes it clear that these parameters describe the absolute position of the level, not the relative transformation between levels.

When combined with the `spatial` convention, layout entries MAY include:

|                       | Type       | Description                                                              | Required |
| --------------------- | ---------- | ------------------------------------------------------------------------ | -------- |
| **spatial:transform** | `number[]` | Affine transformation matrix (6 parameters) describing absolute position | No       |
| **spatial:shape**     | `number[]` | Shape of the raster in pixels [height, width]                            | No       |

**Example:**

```json
{
  "asset": "r10m",
  "transform": {
    "scale": [1.0, 1.0],
    "translation": [0.0, 0.0]
  },
  "spatial:transform": [10.0, 0.0, 500000.0, 0.0, -10.0, 5000000.0],
  "spatial:shape": [10000, 10000]
}
```

**Note:** The `transform` object contains **relative** transformations (how to go from one level to another), while `spatial:transform` and `spatial:shape` describe **absolute** positioning in the coordinate space.

#### Convention-Specific Transformations

Other conventions MAY define their own transformation parameters. Relative transformation parameters should be placed inside the `transform` object, while absolute positioning parameters should be placed at the layout entry level. Implementations SHOULD document any convention-specific transformation parameters they introduce.

**Transformation Semantics**:

When `scale` and `translation` are used within the `transform` object:

- **Scale** is the ratio of the cell size of the current level to the cell size of the source level (the level named in `derived_from`). It is the multiplicative factor applied to array positions when transforming from the current level to the source level:
  - Scale > 1.0: The current level has a lower resolution (e.g., scale of 2.0 means position [10, 20] in the current level corresponds to position [20, 40] in the source level)
  - Scale = 1.0: No scaling (same resolution)
  - Scale < 1.0: The current level has a higher resolution (e.g., scale of 0.5 means position [10, 20] in the current level corresponds to position [5, 10] in the source level)
- **Translation** is the offset added after the scaling, in the array positions of the source level. Its value depends on the point of a cell that a position refers to. For a 2× average, it is `[0.5, 0.5]` when positions refer to cell centers (see [array-based-pyramid.json](examples/array-based-pyramid.json)) and `[0.0, 0.0]` when positions refer to cell corners, as with the `"pixel"` registration of the `spatial` convention (see [geospatial-pyramid.json](examples/geospatial-pyramid.json)).

These transformations allow clients to map coordinates between levels and determine spatial extents without needing to understand the specific resampling algorithm.

#### resampling_method

Resampling method used for resampling operations (downsampling or upsampling)

- **Type**: `string`
- **Required**: No

The resampling method can be any string value describing the algorithm used for resampling. Common methods for downsampling include `"nearest"`, `"average"`, `"bilinear"`, `"cubic"`, `"cubic_spline"`, `"lanczos"`, `"mode"`, `"max"`, `"min"`, `"med"`, `"sum"`, `"q1"`, `"q3"`, `"rms"`, `"gauss"`. For upsampling, methods like `"nearest"`, `"bilinear"`, `"cubic"`, `"lanczos"` are commonly used. Any method can be specified to support emerging resampling techniques.

The same method SHALL apply across all levels unless overridden at the level-specific `resampling_method`.

### Hierarchical Layout

Multiscale datasets SHOULD follow a specific hierarchical structure:

1. **Multiscale Group**: Contains `multiscales` metadata
2. **Resolution Level Groups**: Child groups containing data at different resolutions

```text
multiscales/                 # Group with `multiscales` metadata
├── 0/                       # First resolution level (highest resolution)
│   ├── data                 # Data variable
│   └── ...
├── 1/                       # Second resolution level
│   ├── data                 # Data at lower resolution
│   └── ...
└── 2/                       # Third resolution level
    ├── data
    └── ...
```

All levels SHOULD be stored in child groups with names matching layout keys (e.g., `0`, `1`, `2`, or custom names).

### Group Discovery Methods

The multiscales metadata enables complete discovery of the multiscale collection structure through the layout mechanism:

- The `layout` definition specifies the exact set of resolution levels through its array of group names
- Each group name corresponds to a child group in the multiscale hierarchy
- Variable discovery within each level follows standard Zarr metadata conventions

### Consolidated Metadata

Consolidated metadata SHOULD be used for multiscale groups to ensure complete discoverability of pyramid structure and metadata without requiring individual access to each child dataset.

#### Requirements

1. **Zarr Consolidated Metadata**: The multiscale group SHOULD use Zarr's consolidated metadata feature to expose metadata from all child groups and arrays at the group level.

2. **Variable Discovery**: The consolidated metadata SHOULD include complete variable listings for all resolution levels, enabling clients to understand the full pyramid structure without traversing child groups.

### Validation Rules

- **Level Consistency**: Resolution level group names SHALL match children group path values in the `layout` array

## Examples

See the [examples](examples/) directory for complete Zarr convention metadata examples:

- [power-of-2-pyramid.json](examples/power-of-2-pyramid.json) - Simple power-of-2 pyramid with 3 resolution levels
- [custom-pyramid-levels.json](examples/custom-pyramid-levels.json) - Custom pyramid levels with named groups
- [array-based-pyramid.json](examples/array-based-pyramid.json) - Array-based layout demonstrating direct array references using paths with `/` separator (e.g., `"0/data"`)
- [sentinel-2-multiresolution.json](examples/sentinel-2-multiresolution.json) - Sentinel-2 multi-resolution layout with bands at different resolutions (10m, 20m, and 60m)
- [dem-multiresolution.json](examples/dem-multiresolution.json) - Digital Elevation Model with multiple resolution levels including 30m, downsampled levels (90m, 270m), and upsampled level (10m super-resolution)
- [geospatial-pyramid.json](examples/geospatial-pyramid.json) - Geospatial pyramid composed with the `spatial` and `proj` conventions

## Composition with Domain-Specific Metadata

This generic multiscales specification is designed to be composed with domain-specific metadata:

### Geospatial Data

For geospatial data, combine with `proj:*` attributes from the [`proj` convention](https://github.com/zarr-conventions/proj) for CRS information and `spatial:*` attributes from the [`spatial` convention](https://github.com/zarr-conventions/spatial) for coordinate transformation:

```json
{
  "zarr_format": 3,
  "node_type": "group",
  "attributes": {
    "zarr_conventions": [
      {
        "schema_url": "https://raw.githubusercontent.com/zarr-conventions/multiscales/refs/tags/v0.1/schema.json",
        "spec_url": "https://github.com/zarr-conventions/multiscales/blob/v0.1/README.md",
        "uuid": "d35379db-88df-4056-af3a-620245f8e347",
        "name": "multiscales",
        "description": "Multiscale layout of zarr datasets"
      },
      {
        "schema_url": "https://raw.githubusercontent.com/zarr-conventions/proj/refs/tags/v0.1/schema.json",
        "spec_url": "https://github.com/zarr-conventions/proj/blob/v0.1/README.md",
        "uuid": "f17cb550-5864-4468-aeb7-f3180cfb622f",
        "name": "proj",
        "description": "Coordinate reference system information for geospatial data"
      },
      {
        "schema_url": "https://raw.githubusercontent.com/zarr-conventions/spatial/refs/tags/v0.1/schema.json",
        "spec_url": "https://github.com/zarr-conventions/spatial/blob/v0.1/README.md",
        "uuid": "689b58e2-cf7b-45e0-9fff-9cfc0883d6b4",
        "name": "spatial",
        "description": "Spatial coordinate information"
      }
    ],
    "multiscales": {
      "layout": [
        {
          "asset": "0",
          "transform": { "scale": [1.0, 1.0], "translation": [0.0, 0.0] },
          "spatial:transform": [10.0, 0.0, 500000.0, 0.0, -10.0, 5000000.0]
        },
        {
          "asset": "1",
          "derived_from": "0",
          "transform": { "scale": [2.0, 2.0], "translation": [0.0, 0.0] },
          "spatial:transform": [20.0, 0.0, 500000.0, 0.0, -20.0, 5000000.0]
        }
      ]
    },
    "proj:code": "EPSG:32633",
    "spatial:dimensions": ["Y", "X"],
    "spatial:bbox": [500000.0, 4900000.0, 600000.0, 5000000.0]
  }
}
```

The `spatial` convention requires `spatial:transform` on each layout item, and it does not permit `spatial:transform` or `spatial:shape` in the root attributes of a group that has a `multiscales` layout.

The `proj` and `spatial` properties of a group apply only to the arrays that are direct children of that group. When the layout assets are groups, as in this example, each of these groups declares `proj` and `spatial` again for its own arrays.

### Bioimaging Data

For bioimaging, spatial metadata can be integrated directly at each level following OME-NGFF conventions while using this specification for the pyramid structure.

## Versioning and Compatibility

This convention is identified by its permanent UUID (`d35379db-88df-4056-af3a-620245f8e347`). The UUID MUST NOT change across versions.

From `v1.0`, the convention follows the compatibility rules of [Semantic Versioning](https://semver.org/), using only a major and a minor number. The `v0.x` versions were pre-stable. The version is the tag in the `schema_url` (for example, `v1.0`), which is required. The `spec_url` is optional; when it is present, its tag MUST agree with the tag in the `schema_url`. The convention does not define a separate `version` attribute. This means:

- A minor version (for example, `v1.0` to `v1.1`) only adds optional properties, or permitted values for existing properties. Data that is valid for `v1.0` stays valid, with the same meaning, for each later `v1.x` version.
- In the `multiscales` object, its layout objects and their `transform` objects, names without a namespace prefix are reserved for this convention. Writers MUST NOT use a name without a prefix that this convention does not define, so that a later minor version can define it. Names with the prefix of another convention (for example, `spatial:transform`) are permitted.
- Forward compatibility is not guaranteed: data that declares `v1.1` does not validate against the `v1.0` schema, and a reader written for `v1.0` may not understand a property or value that `v1.1` adds.
- A change that makes valid data invalid, or that changes its meaning, needs a new major version.
- A tag is never moved. There is no patch number, so a correction to the text that changes no requirement is published as a new minor version.

The schema of each `v1.x` version accepts the `schema_url` and `spec_url` of that version and of each earlier `v1.x` version. It does not accept the URLs of a later version, of `v0.x`, or of another major version.

### Compatibility Guarantees

Per the Zarr Conventions Framework, this convention is safely ignorable: it changes only how data is _interpreted_, never how it is encoded or stored.

- An implementation that does not recognize this convention (by its UUID), or that encounters a newer version of it, MUST still be able to read the underlying Zarr arrays correctly.
- Implementations SHOULD gracefully handle unknown optional fields rather than failing, so that additive changes do not break existing readers.
- A reader that finds a value that it does not recognize for a property of this convention SHOULD treat that property as unreadable and report it, rather than guess its meaning.

## Implementation Notes

### Transform Object

The `transform` object explicitly captures the **relative** coordinate transformation between resolution levels. This approach has several advantages:

1. **Explicit vs. Implicit**: Clients don't need to infer transformations from resampling factors; the exact coordinate mapping is specified
2. **Flexibility**: Supports arbitrary resampling schemes (both downsampling and upsampling) with precise coordinate relationships. The transform object contains relative transformation parameters (scale, translation)
3. **Composability**: Domain-specific coordinate systems can build upon these transformations. Absolute positioning information (e.g., `spatial:transform` for geospatial data) is placed at the layout entry level, outside the transform object
4. **Graph Structure**: Allows flexible pyramid topologies where any level can reference any other level via `derived_from`
5. **Clarity**: Separating relative transformations (inside `transform`) from absolute positioning (outside `transform`) makes the intent clear and avoids confusion

## References

- [OME-NGFF Multiscale Specification](https://ngff.openmicroscopy.org/latest/#multiscales-metadata)
- [Zarr Specifications Discussion on Multiscales](https://github.com/zarr-developers/zarr-specs/issues/50)
- [GeoZarr Specification](https://github.com/zarr-developers/geozarr-spec)

## Acknowledgements

The template is based on the [STAC extensions template](https://github.com/stac-extensions/template/blob/main/README.md).

The convention was copied and modified from [EOPF-Explorer data-model](https://github.com/EOPF-Explorer/data-model/blob/main/attributes/multiscales/).
