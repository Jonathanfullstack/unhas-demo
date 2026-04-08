FROM node:18-alpine

# Instalar dependências do sistema
RUN apk add --no-cache postgresql-client

# Criar diretório da aplicação
WORKDIR /usr/src/app

# Copiar package files
COPY package*.json ./

# Instalar dependências
RUN npm ci --only=production

# Copiar código da aplicação
COPY . .

# Expor porta
EXPOSE 3000

# Variáveis de ambiente
ENV NODE_ENV=production

# Comando para iniciar
CMD ["npm", "start"]
