# Corporate Lambda Template

Template corporativa para desplegar funciones AWS Lambda mediante AWS SAM, CloudFormation, CodeBuild y CodePipeline.

## Estructura del proyecto

```text
.
├── buildspec.yml
├── template.yaml
├── samconfig.toml
└── src/
```

## Archivos

| Archivo          | Descripción                                                              |
| ---------------- | ------------------------------------------------------------------------ |
| `buildspec.yml`  | Define el proceso de validación, construcción y despliegue en CodeBuild. |
| `template.yaml`  | Plantilla SAM/CloudFormation que define la infraestructura de la Lambda. |
| `samconfig.toml` | Configuración de despliegue y parámetros del stack.                      |
| `src/`           | Código fuente de la Lambda y dependencias.                               |

<br>

# Flujo de despliegue

```text
Git Push
    ↓
CodePipeline
    ↓
CodeBuild
    ↓
sam validate
    ↓
sam build
    ↓
sam deploy
    ↓
CloudFormation
    ↓
AWS Lambda
```
<br>

# Crear una nueva Lambda

## 1. Clonar la plantilla

Crear un nuevo repositorio utilizando esta plantilla corporativa.


## 2. Configurar Runtime y Handler

Modificar directamente en `template.yaml`:

### Python

```yaml
Runtime: python3.13
Handler: app.lambda_handler
```

Archivo esperado:

```text
src/
└── app.py
```

### Node.js

```yaml
Runtime: nodejs22.x
Handler: index.handler
```

Archivo esperado:

```text
src/
└── index.js
```

<br>

## 3. Agregar código fuente

Todo el código debe colocarse dentro de:

```text
src/
```

Ejemplos:

### Python

```text
src/
├── app.py
└── requirements.txt
```

### Node.js

```text
src/
├── index.js
└── package.json
```

AWS SAM detectará automáticamente las dependencias durante el proceso de build.

<br>

## 4. Configurar despliegue

Editar `samconfig.toml`.

Ejemplo:

```toml
stack_name = "my-lambda-stack"

parameter_overrides = [
    "FunctionName=my-lambda",
    "Timeout=30",
    "LayerArns=NONE",
    "EnableVpc=false",
    "SubnetIds=NONE",
    "SecurityGroupIds=NONE"
]
```

<br>

# Parámetros disponibles

## FunctionName

Nombre de la función Lambda.

Ejemplo:

```toml
"FunctionName=my-lambda"
```

<br>

## Timeout

Tiempo máximo de ejecución en segundos.

Ejemplo:

```toml
"Timeout=30"
```

<br>

## LayerArns

Layers asociadas a la Lambda.

Sin layers:

```toml
"LayerArns=NONE"
```

Una layer:

```toml
"LayerArns=arn:aws:lambda:region:account:layer:layer-name:1"
```

Varias layers:

```toml
"LayerArns=arn1,arn2,arn3"
```

<br>

## EnableVpc

Determina si la Lambda será desplegada dentro de una VPC.

Lambda pública:

```toml
"EnableVpc=false"
```

Lambda privada:

```toml
"EnableVpc=true"
```

<br>

## SubnetIds

Subnets utilizadas por la Lambda privada.

Ejemplo:

```toml
"SubnetIds=subnet-123,subnet-456"
```

Cuando no se utilice VPC:

```toml
"SubnetIds=NONE"
```

<br>

## SecurityGroupIds

Security Groups utilizados por la Lambda privada.

Ejemplo:

```toml
"SecurityGroupIds=sg-123456"
```

Cuando no se utilice VPC:

```toml
"SecurityGroupIds=NONE"
```

<br>

# Ejemplos

## Lambda pública

```toml
parameter_overrides = [
    "FunctionName=my-public-lambda",
    "Timeout=30",
    "LayerArns=NONE",
    "EnableVpc=false",
    "SubnetIds=NONE",
    "SecurityGroupIds=NONE"
]
```

<br>

## Lambda privada

```toml
parameter_overrides = [
    "FunctionName=my-private-lambda",
    "Timeout=30",
    "LayerArns=NONE",
    "EnableVpc=true",
    "SubnetIds=subnet-123,subnet-456",
    "SecurityGroupIds=sg-123456"
]
```

<br>

## Lambda con Layers

```toml
parameter_overrides = [
    "FunctionName=my-python-lambda",
    "Timeout=30",
    "LayerArns=arn1,arn2",
    "EnableVpc=false",
    "SubnetIds=NONE",
    "SecurityGroupIds=NONE"
]
```

<br>

# Notas

* Runtime y Handler se configuran directamente en `template.yaml`.
* Todo el código fuente debe vivir dentro de `src/`.
* AWS SAM instalará automáticamente dependencias detectadas mediante:

  * `requirements.txt` para Python.
  * `package.json` para Node.js.
* Las Layers son opcionales.
* La configuración VPC es opcional.
* Los cambios se despliegan automáticamente al realizar push al repositorio en la rama main.

<br>

# Consideraciones adicionales

## Roles IAM

La plantilla crea un rol IAM dedicado para cada función Lambda utilizando el siguiente formato:

```text
<FunctionName>-role
```

Ejemplo:

```text
Lambda: inventory-sync

Role: inventory-sync-role
```
Esto facilita la identificación, auditoría y administración de permisos asociados a cada función.

### Permisos base incluidos

Cada rol se crea con las siguientes políticas administradas de AWS:

- AWSLambdaBasicExecutionRole
- AWSLambdaVPCAccessExecutionRole

<br>

## Permisos AWS

La plantilla incluye únicamente los permisos básicos necesarios para la ejecución de una Lambda:

* AWSLambdaBasicExecutionRole
* AWSLambdaVPCAccessExecutionRole

Si la función requiere acceso a otros servicios de AWS, el desarrollador deberá agregar los permisos necesarios dentro del recurso `LambdaExecutionRole` en `template.yaml`.

### Ejemplo: Acceso a S3

```yaml
LambdaExecutionRole:
  Type: AWS::IAM::Role

  Properties:
    ...

    Policies:
      - PolicyName: S3Access

        PolicyDocument:
          Version: '2012-10-17'

          Statement:
            - Effect: Allow

              Action:
                - s3:GetObject
                - s3:PutObject

              Resource:
                - arn:aws:s3:::my-bucket/*
```

### Ejemplo: Acceso a DynamoDB

```yaml
LambdaExecutionRole:
  Type: AWS::IAM::Role

  Properties:
    ...

    Policies:
      - PolicyName: DynamoDBAccess

        PolicyDocument:
          Version: '2012-10-17'

          Statement:
            - Effect: Allow

              Action:
                - dynamodb:GetItem
                - dynamodb:PutItem

              Resource:
                - arn:aws:dynamodb:region:account:table/my-table
```

### Ejemplo: Acceso a SQS

```yaml
LambdaExecutionRole:
  Type: AWS::IAM::Role

  Properties:
    ...

    Policies:
      - PolicyName: SQSAccess

        PolicyDocument:
          Version: '2012-10-17'

          Statement:
            - Effect: Allow

              Action:
                - sqs:ReceiveMessage
                - sqs:DeleteMessage

              Resource:
                - arn:aws:sqs:region:account:queue-name
```

La plantilla no incluye permisos adicionales por defecto siguiendo el principio de mínimo privilegio.


<br>

## Variables de entorno

Las variables de entorno sensibles no deben almacenarse en el repositorio.

Ejemplos:

* Contraseñas
* API Keys
* Tokens
* Credenciales de bases de datos

Estas variables deben configurarse directamente en AWS Lambda o mediante los mecanismos definidos por el equipo de infraestructura.

<br>

## Archivo .gitignore

Se recomienda ignorar los siguientes archivos y directorios:

### Python

```text
__pycache__/
*.pyc
.venv/
venv/
```

### Node.js

```text
node_modules/
npm-debug.log*
```

### AWS SAM

```text
.aws-sam/
```

### Sistema operativo y editores

```text
.vscode/
.idea/
.DS_Store
```

### Variables de entorno

```text
.env
.env.*
```

Nunca subir credenciales o información sensible al repositorio.
