use crate::structures::CLiLogin;
use keyring::Entry;
use reqwest::{StatusCode, blocking::Client};
use std::io::{self, Write};
use crate::init::get_base_domain;
use moor::get_config_path;
use url::{Url};


pub fn init_login(user_name: &str) {
    // checking the base domain
    let base_domain= match get_base_domain(&get_config_path()) {
        Ok(v)=>v.basedomain,
        Err(_)=>{
            println!("Please setup using 'moor init'");
            return;
        }   
    };
    let _base_domain= Url::parse(&base_domain).unwrap().join("/v1/cli_functions/").unwrap();
    println!("{}",_base_domain);
    // if let Err(e) = save_cread(user_name.trim(),&base_domain) {
    //     println!("Error: {}", e);
    //     return;
    // }
    println!("Credential Saved")
}

fn check_cread(user_name: &str, token: &str,base_domain:&str) -> Result<(), Box<dyn std::error::Error>> {
    let payload = CLiLogin {
        username: user_name.to_string(),
        token: token.to_string(),
    };
    // checking a cread from server
    let resp = Client::new()
        .post(format!("{base_domain}login/"))
        .json(&payload)
        .send()?;

    if resp.status() == StatusCode::OK {
        Ok(())
    } else if resp.status() == StatusCode::NOT_FOUND {
        Err("Wrong Credential Provided".into())
    } else {
        Err(format!(
            "Something went wrong in the server StatusCode ({})",
            resp.status()
        )
        .into())
    }
}

fn save_cread(user_name: &str,base_domain:&str) -> Result<(), Box<dyn std::error::Error>> {
    let mut token = String::new();
    print!("Enter Password: ");
    io::stdout().flush()?;
    io::stdin().read_line(&mut token)?;
    check_cread(user_name, &token,base_domain)?;
    let entry = Entry::new("Moorage", "Etheric_Sea")?;
    entry.set_password(&token)?;
    Ok(())
}
