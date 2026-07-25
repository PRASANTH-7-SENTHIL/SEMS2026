const { Client } = require('pg');

async function testConnection() {
  const ports = [5432, 3000];
  for (const port of ports) {
    console.log(`Probing PostgreSQL on port ${port}...`);
    const client = new Client({
      host: 'localhost',
      port: port,
      user: 'postgres',
      password: 'postgres',
      database: 'postgres',
    });

    try {
      await client.connect();
      console.log(`SUCCESS: Connected to PostgreSQL on port ${port}!`);
      
      const res = await client.query("SELECT datname FROM pg_database WHERE datname = 'sems'");
      if (res.rows.length === 0) {
        console.log("Database 'sems' does not exist.");
      } else {
        console.log("Database 'sems' exists!");
      }
      
      await client.end();
    } catch (err) {
      console.log(`FAILED on port ${port}:`);
      console.error(err);
    }
  }
}

testConnection();
