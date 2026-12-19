use moor::{get_docker_path,get_config_path};
use std::{io::{self, Write}};
use crate::structures::MoorConfig;
use std::path::{Path};

pub fn init(){
    if let Err(e)=get_docker_path(){
        println!("Docker error: {}",e);
    }
    let config_path=get_config_path();
    let mut  base_url=String::new();
    print!("Enter Domain (ex: http(s)://example.com ):  ");
    io::stdout().flush().unwrap();
    io::stdin().read_line(&mut base_url).unwrap();
    // TODO: write code to check the domain correctness
    let cfg= MoorConfig{
        basedomain:base_url.trim().to_string()
    };
    let s = toml::to_string_pretty(&cfg).unwrap();
    if let Some(dir) = config_path.parent() {
    std::fs::create_dir_all(dir).unwrap();
    }
    std::fs::write(config_path, s).unwrap();
}

pub fn get_base_domain(config_path:&Path)->Result<MoorConfig, Box<dyn std::error::Error>>{
    let cfg: MoorConfig = toml::from_str(&std::fs::read_to_string(config_path)?)?;
    Ok(cfg)
}